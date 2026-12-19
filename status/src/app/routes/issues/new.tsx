import { type UseMutationResult, type UseQueryResult, useQuery } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { hasClaudeLabel } from "@/api/issue";
import { fetchThreadById, workspaceQueryKeys } from "@/api/workspace";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ISSUES_PATH, issuePath, RELOAD_INTERVAL_MS } from "@/config/dashboard";
import { useCreateIssue } from "@/features/dashboard/hooks/use-create-issue";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { chatTextOfReply, draftOfReply, type IssueDraft, spokenPart, withCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { type Message, type Thread, type Turn, TurnState, type Workspace } from "@/features/workspace/types/workspace";
import { isStoppedTurn, lostRuns, newThreadId } from "@/features/workspace/utils/workspace";
import type { NewIssue } from "@/types/dashboard";
import type { Issue, WorkflowRun } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";
import own from "@styles/app/routes/issues/new.module.css";

// 작업 공간 이름 규칙(영문 소문자로 시작)에 맞지 않아 사람이 만든 작업 공간과 겹치지 않는다
const DRAFT_WORKSPACE: string = "_issue-draft";

export function NewIssueRoute(): JSX.Element {
  const [threadId] = useState<string>(() => newThreadId(Date.now()));
  const [message, setMessage] = useState<string>("");
  // 보낸 뒤 역할이 첫 기록을 남길 때까지(30초쯤) 보낸 말을 대화창에 먼저 보인다
  // 보낼 때의 차례 수와 잃은 실행 수를 기억해, 어느 쪽이든 늘면 기다림을 끝낸다
  const [waiting, setWaiting] = useState<{ prompt: string; turns: number; lost: number } | null>(null);
  // 사람이 직접 고칠 수 있게 초안은 입력 칸의 값으로 둔다. 새 초안이 오면 덮어쓴다
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [appliedRun, setAppliedRun] = useState<number>(0);

  const workspace: Workspace = { name: DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" };
  const send: UseMutationResult<void, Error, Message> = useSendMessage();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const threadQuery: UseQueryResult<Thread | null, Error> = useQuery({
    queryKey: workspaceQueryKeys.thread(DRAFT_WORKSPACE, threadId),
    queryFn: (): Promise<Thread | null> => fetchThreadById(DRAFT_WORKSPACE, threadId),
    refetchInterval: RELOAD_INTERVAL_MS,
    enabled: send.isSuccess || waiting !== null,
  });
  const create: UseMutationResult<Issue, Error, NewIssue> = useCreateIssue();

  const turns: readonly Turn[] = threadQuery.data?.turns ?? [];
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const now: number = Date.now();
  // 대화와 실행 목록은 따로 읽어, 막 끝난 실행은 대화를 한 번 더 읽을 때까지 잃은 것으로 보지 않는다
  const lost: WorkflowRun[] = lostRuns(runs, DRAFT_WORKSPACE, threadId, turns)
    .filter((run: WorkflowRun) => now - Date.parse(run.updated_at) > 2 * RELOAD_INTERVAL_MS);
  if (waiting !== null && (turns.length > waiting.turns || lost.length > waiting.lost)) {
    setWaiting(null);
  }
  const last: Turn | undefined = turns.at(-1);
  const isBusy: boolean = waiting !== null
    || last !== undefined && last.state === TurnState.RUNNING && !isStoppedTurn(last, runs, now);

  // 새 초안이 담긴 차례가 오면 오른쪽 칸을 그 초안으로 바꾼다
  const draftTurn: Turn | undefined = [...turns].reverse().find((turn: Turn) => draftOfReply(turn.reply) !== null);
  if (draftTurn !== undefined && draftTurn.run !== appliedRun) {
    const draft: IssueDraft = draftOfReply(draftTurn.reply) as IssueDraft;
    setAppliedRun(draftTurn.run);
    setTitle(draft.title);
    setBody(draft.body);
  }
  const ready: boolean = title.trim() !== "" && doneChecklist(body).length > 0;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const prompt: string = message.trim();
    if (prompt === "" || isBusy || send.isPending) {
      return;
    }
    setWaiting({ prompt: prompt, turns: turns.length, lost: lost.length });
    setMessage("");
    send.mutate({ workspace: workspace, threadId: threadId, prompt: withCurrentDraft(prompt, { title: title, body: body }), mode: "issue-draft" }, {
      onError: (): void => {
        setWaiting(null);
        setMessage(prompt);
      },
    });
  }

  return (
    <section>
      <PageHeader
        title="새 이슈"
        description="하고 싶은 일을 대충 적으면 Claude 가 저장소 코드를 읽고, 되묻고, 초안을 써요. 대화로 다듬은 뒤 맡기세요."
      >
        {null}
      </PageHeader>
      <div className={own.layout}>
        <div className={own.chat}>
          <ol className={own.turns} aria-live="polite">
            {turns.length === 0 && waiting === null
              ? <li className={own.hint}>예: "장바구니에 배송비 넣어 주세요"</li>
              : null}
            {turns.map((turn: Turn) => (
              <TurnBubbles key={turn.run} turn={turn} isStopped={isStoppedTurn(turn, runs, now)} />
            ))}
            {waiting !== null
              ? (
                <>
                  <li className={own.user}>{waiting.prompt}</li>
                  <li className={own.agent}>Actions 에서 Claude 를 깨우는 중이에요. 30초쯤 걸려요.</li>
                </>
              )
              : null}
            {lost.map((run: WorkflowRun) => (
              <li key={run.id} className={own.agent} role="alert">
                실행이 대화를 남기지 못하고 끝났어요. <a href={run.html_url}>실행 보기</a>
              </li>
            ))}
          </ol>
          {send.isError
            ? (isOldWorkflow(send.error)
              ? <p role="alert">저장소의 .github/workflows/claude-workspace.yml 이 예전 것이라 mode 입력이 없어요. 엔진 template 폴더의 새 파일로 바꿔 주세요.</p>
              : <QueryErrorNotice error={send.error} />)
            : null}
          {threadQuery.isError ? <QueryErrorNotice error={threadQuery.error} /> : null}
          <form className={own.composer} onSubmit={submit}>
            <textarea
              rows={3}
              aria-label="Claude 에게 보낼 말"
              value={message}
              placeholder="하고 싶은 일, 질문의 답, 또는 초안에서 고칠 점"
              onChange={(event): void => setMessage(event.target.value)}
              onKeyDown={(event): void => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className={own.composerActions}>
              <span className={own.hint}>{isBusy ? "Claude 가 답하는 중이에요." : "보내면 Actions 에서 Claude 가 돌아요. 한 번에 1분쯤 걸려요."}</span>
              <button type="submit" data-variant="primary" disabled={isBusy || send.isPending}>보내기</button>
            </div>
          </form>
        </div>
        <div className={styles.form}>
          <label className={styles.field}>
            <span>제목</span>
            <input value={title} placeholder="Claude 가 초안을 쓰면 채워져요" onChange={(event): void => setTitle(event.target.value)} />
          </label>
          <label className={styles.field}>
            <span>본문 <small>## 완료 기준 아래 체크리스트가 있어야 맡길 수 있어요.</small></span>
            <textarea rows={18} value={body} onChange={(event): void => setBody(event.target.value)} />
          </label>
          <div className={styles.actions}>
            <Link className="button" to={ISSUES_PATH}>취소</Link>
            <button type="button" data-variant="primary" disabled={!ready || create.isPending} onClick={(): void => create.mutate({ title: title.trim(), body: body })}>
              이슈로 맡기기
            </button>
          </div>
        </div>
      </div>
      {create.isError ? <QueryErrorNotice error={create.error} /> : null}
      {create.isSuccess
        ? <p role="status">이슈를 만들었어요: <Link to={issuePath(create.data.number, "overview")}>#{create.data.number}</Link></p>
        : null}
      {create.isSuccess && !hasClaudeLabel(create.data)
        ? <p role="alert">토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.</p>
        : null}
    </section>
  );
}

function TurnBubbles({ turn, isStopped }: { readonly turn: Turn; readonly isStopped: boolean }): JSX.Element {
  // 도는 중이면 마지막 활동 한 줄로 무엇을 읽는지 보인다
  const lastActivity: string = turn.activity.trim().split("\n").at(-1) ?? "";
  let reply: string = chatTextOfReply(turn.reply);
  if (isStopped) {
    reply = "실행이 중간에 멈췄어요. 다시 보내 주세요.";
  } else if (turn.state === TurnState.RUNNING) {
    reply = lastActivity === "" ? "코드를 읽는 중이에요…" : `코드를 읽는 중이에요… ${lastActivity}`;
  }
  return (
    <>
      <li className={own.user}>{spokenPart(turn.prompt)}</li>
      <li className={own.agent}>{reply}</li>
    </>
  );
}

// 예전 템플릿을 복사한 저장소는 mode 입력이 없어 GitHub 이 422 로 거절한다
function isOldWorkflow(error: Error): boolean {
  return error instanceof ApiError && error.status === 422 && error.reason.includes("Unexpected inputs");
}
