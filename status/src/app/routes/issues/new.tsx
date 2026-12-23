import { type UseMutationResult, type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type JSX, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { fetchThreadById, markThreadIssue, workspaceQueryKeys } from "@/api/workspace";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  DRAFTS_PATH, ISSUE_DRAFT_WORKSPACE, ISSUES_PATH, issuePath, LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS,
} from "@/config/dashboard";
import { useCreateIssue } from "@/features/dashboard/hooks/use-create-issue";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import {
  DRAFT_STATE_TEXT, DraftState, type DraftSummary, summarizeDrafts,
} from "@/features/dashboard/utils/draft-threads";
import {
  chatTextOfReply, draftOfReply, type IssueDraft, spokenPart, withCurrentDraft,
} from "@/features/dashboard/utils/issue-draft";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { type Message, type Thread, type Turn, TurnState, type Workspace } from "@/features/workspace/types/workspace";
import { busyRun, isStoppedTurn, lostRuns, newThreadId } from "@/features/workspace/utils/workspace";
import type { NewIssue } from "@/types/dashboard";
import type { Issue, WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { hasClaudeLabel } from "@/utils/claude-label";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/form.module.css";
import own from "@styles/app/routes/issues/new.module.css";

const DRAFT_WORKSPACE: string = ISSUE_DRAFT_WORKSPACE;
// 맨 아래에서 이만큼 안이면 새 말이 올 때 따라 내려간다. 위를 읽고 있으면 그대로 둔다
const STICK_DISTANCE_PX: number = 80;
const EXAMPLES: readonly string[] = [
  "장바구니에 배송비 넣어 주세요",
  "할인율이 0~100 밖이면 에러 나게 해 주세요",
  "formatPrice 가 소수점 금액을 이상하게 보여 줘요",
];

// 초안 본문을 그려 볼지, 마크다운 글로 고칠지
enum BodyMode {
  PREVIEW = "preview",
  EDIT = "edit",
}

const BODY_MODES: readonly { readonly value: BodyMode; readonly label: string }[] = [
  { value: BodyMode.PREVIEW, label: "미리 보기" },
  { value: BodyMode.EDIT, label: "직접 고치기" },
];

interface Waiting {
  readonly prompt: string;
  readonly turns: number;
  readonly lost: number;
}

// 주소의 thread 는 기록 파일 경로와 실행 입력에 들어가므로 newThreadId 모양만 받는다
const THREAD_ID: RegExp = /^[a-z0-9]{1,16}$/;

/**
 * 대화는 주소의 ?thread= 로 기억합니다. 다른 화면에 갔다 와도, 새로 고쳐도 같은 대화를 이어 갑니다.
 * 대화가 바뀌면 key 로 화면 상태를 통째로 새로 만듭니다.
 */
export function NewIssueRoute(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const [freshId, setFreshId] = useState<string>(() => newThreadId(Date.now()));
  const param: string | null = searchParams.get("thread");
  const savedId: string | null = param !== null && THREAD_ID.test(param) ? param : null;
  const threadId: string = savedId ?? freshId;

  function open(id: string | null): void {
    if (id === null) {
      setFreshId(newThreadId(Date.now()));
    }
    setSearchParams(id === null ? {} : { thread: id });
  }

  return (
    <IssueDraftChat
      key={threadId}
      threadId={threadId}
      isSaved={savedId !== null}
      onStarted={(): void => setSearchParams({ thread: threadId }, { replace: true })}
      onOpen={open}
    />
  );
}

interface IssueDraftChatProps {
  readonly threadId: string;
  // 주소에 있던 대화면 처음부터 기록을 읽는다
  readonly isSaved: boolean;
  readonly onStarted: () => void;
  readonly onOpen: (id: string | null) => void;
}

function IssueDraftChat({ threadId, isSaved, onStarted, onOpen }: IssueDraftChatProps): JSX.Element {
  const [message, setMessage] = useState<string>("");
  // 보낼 때의 차례 수와 잃은 실행 수를 기억해, 어느 쪽이든 늘면 기다림을 끝낸다
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  // 사람이 직접 고칠 수 있게 초안은 입력 칸의 값으로 둔다. 새 초안이 오면 덮어쓴다
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [appliedRun, setAppliedRun] = useState<number>(0);
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<boolean>(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const workspace: Workspace = { name: DRAFT_WORKSPACE, branch: `claude-draft/${threadId}`, folder: "" };
  const send: UseMutationResult<void, Error, Message> = useSendMessage();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const threadQuery: UseQueryResult<Thread | null, Error> = useQuery({
    queryKey: workspaceQueryKeys.thread(DRAFT_WORKSPACE, threadId),
    queryFn: (): Promise<Thread | null> => fetchThreadById(DRAFT_WORKSPACE, threadId),
    // 답하는 동안에는 활동을 2초마다 읽는다. 바뀌지 않은 응답은 304 라 사용량이 들지 않는다. 멈춘 차례는 기다리지 않는다
    refetchInterval: (query): number => {
      const lastTurn: Turn | undefined = query.state.data?.turns.at(-1);
      const isAnswering: boolean = lastTurn !== undefined && lastTurn.state === TurnState.RUNNING
        && !isStoppedTurn(lastTurn, runsQuery.data ?? [], Date.now());
      return waiting !== null || isAnswering ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
    enabled: isSaved || send.isSuccess || waiting !== null,
  });
  const create: UseMutationResult<Issue, Error, NewIssue> = useCreateIssue();
  const queryClient = useQueryClient();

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
  // 화면을 떠났다 오면 waiting 은 사라진다. 실행이 아직 첫 차례를 남기지 않았어도 실행 목록으로 바쁨을 안다
  const queued: WorkflowRun | null = waiting === null ? busyRun(runs, DRAFT_WORKSPACE, threadId) : null;
  const isBusy: boolean = waiting !== null || queued !== null
    || last !== undefined && last.state === TurnState.RUNNING && !isStoppedTurn(last, runs, now);

  // 새 초안이 담긴 차례가 오면 오른쪽 칸을 그 초안으로 바꾼다
  const draftTurn: Turn | undefined = [...turns].reverse().find((turn: Turn) => draftOfReply(turn.reply) !== null);
  if (draftTurn !== undefined && draftTurn.run !== appliedRun) {
    const draft: IssueDraft = draftOfReply(draftTurn.reply) as IssueDraft;
    setAppliedRun(draftTurn.run);
    setTitle(draft.title);
    setBody(draft.body);
    // 새 초안은 그려서 먼저 보여 준다. 고칠 곳이 있으면 직접 고치기로 바꾼다
    setBodyMode(BodyMode.PREVIEW);
  }
  // 본문이 비면 그려 볼 것이 없으니 바로 쓸 수 있게 한다. 사람이 쓰기 시작하면 EDIT 로 바꿔, 첫 글자에 편집기가 사라지지 않게 한다
  const shownMode: BodyMode = body.trim() === "" ? BodyMode.EDIT : bodyMode;
  const checklistCount: number = doneChecklist(body).length;
  const ready: boolean = title.trim() !== "" && checklistCount > 0;

  // 말이 늘거나 진행 상황이 바뀌면, 맨 아래를 보고 있던 경우에만 따라 내려간다
  useLayoutEffect(() => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null && stickRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [turns.length, last?.state, last?.activity, waiting, lost.length]);

  function followScroll(): void {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller === null) {
      return;
    }
    stickRef.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < STICK_DISTANCE_PX;
    setIsAtBottom(stickRef.current);
  }

  function scrollToBottom(): void {
    stickRef.current = true;
    setIsAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const prompt: string = message.trim();
    if (prompt === "" || isBusy || send.isPending) {
      return;
    }
    stickRef.current = true;
    setWaiting({ prompt: prompt, turns: turns.length, lost: lost.length });
    setMessage("");
    if (!isSaved) {
      onStarted();
    }
    send.mutate({ workspace: workspace, threadId: threadId, prompt: withCurrentDraft(prompt, { title: title, body: body }), mode: "issue-draft" }, {
      onError: (): void => {
        setWaiting(null);
        setMessage(prompt);
      },
    });
  }

  function createIssue(): void {
    create.mutate({ title: title.trim(), body: body }, {
      onSuccess: (issue: Issue): void => {
        // ponytail: 초안 대화 탭에 「이슈로 만듦」을 보이려는 기록이라 실패해도 이슈 만들기는 그대로 성공으로 둔다.
        // 역할이 기록을 쓰는 동안(isBusy)에는 맡기기를 막아 409 로 어긋날 틈을 줄였다
        void markThreadIssue(DRAFT_WORKSPACE, threadId, issue.number)
          .then(() => queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.threads(DRAFT_WORKSPACE) }), () => undefined);
      },
    });
  }

  // 사람이 본문을 고치면 그 자리에서 이어 쓰도록 직접 고치기로 둔다. Claude 의 새 초안은 위에서 다시 미리 보기로 바꾼다
  function editBody(value: string): void {
    setBody(value);
    setBodyMode(BodyMode.EDIT);
  }

  function pickExample(example: string): void {
    setMessage(example);
    textareaRef.current?.focus();
  }

  // 주소로 연 대화는 기록을 읽는 동안 빈 화면을 보이지 않는다
  const isEmpty: boolean = turns.length === 0 && waiting === null && queued === null && lost.length === 0
    && !(isSaved && threadQuery.isPending);

  return (
    <section>
      <PageHeader
        title="새 이슈"
        description="하고 싶은 일을 대충 적으면 Claude 가 저장소 코드를 읽고, 되묻고, 초안을 써요. 대화로 다듬은 뒤 맡기세요."
      >
        {null}
      </PageHeader>
      <div className={own.layout}>
        <section className={own.panel} aria-label="Claude 와 대화">
          <header className={own.panelHead}>
            <h3>대화</h3>
            {/* 빈 화면에는 새로 시작하기와 이어 할 대화 목록이 이미 있어 대화 중일 때만 보인다 */}
            {isEmpty ? null : <button type="button" onClick={(): void => onOpen(null)}>새 대화 시작</button>}
          </header>
          <div ref={scrollRef} className={own.scroll} onScroll={followScroll}>
            {isEmpty
              ? (
                <div className={own.empty}>
                  <p className={own.emptyTitle}>무엇을 맡길까요?</p>
                  <p>한 줄로 적어도 돼요.</p>
                  <div className={own.examples}>
                    {EXAMPLES.map((example: string) => (
                      <button key={example} type="button" className={own.example} onClick={(): void => pickExample(example)}>{example}</button>
                    ))}
                  </div>
                  <PastThreads current={threadId} runs={runs} onOpen={onOpen} />
                </div>
              )
              : (
                <ol className={own.messages} aria-live="polite">
                  {turns.map((turn: Turn) => (
                    <TurnMessages key={turn.run} turn={turn} isStopped={isStoppedTurn(turn, runs, now)} />
                  ))}
                  {waiting !== null
                    ? (
                      <>
                        <UserMessage text={waiting.prompt} at={null} />
                        <ClaudeMessage at={null}><Typing text="Actions 에서 Claude 를 깨우는 중이에요. 30초쯤 걸려요." /></ClaudeMessage>
                      </>
                    )
                    : null}
                  {queued !== null && last?.state !== TurnState.RUNNING
                    ? <ClaudeMessage at={null}><Typing text="보낸 말을 받았어요. Claude 가 일어나는 중이에요." /></ClaudeMessage>
                    : null}
                  {lost.map((run: WorkflowRun) => (
                    <ClaudeMessage key={run.id} at={null} tone="danger">
                      실행이 답을 남기지 못하고 끝났어요. 다시 보내 주세요. <a href={run.html_url}>실행 보기</a>
                    </ClaudeMessage>
                  ))}
                </ol>
              )}
          </div>
          {isAtBottom ? null : <button type="button" className={own.toBottom} onClick={scrollToBottom}>최신 메시지로 ↓</button>}
          <form className={own.composer} onSubmit={submit}>
            {send.isError
              ? (isOldWorkflow(send.error)
                ? <p role="alert">저장소의 .github/workflows/claude-workspace.yml 이 예전 것이라 mode 입력이 없어요. 엔진 template 폴더의 새 파일로 바꿔 주세요.</p>
                : <QueryErrorNotice error={send.error} />)
              : null}
            {threadQuery.isError ? <QueryErrorNotice error={threadQuery.error} /> : null}
            <textarea
              ref={textareaRef}
              rows={2}
              aria-label="Claude 에게 보낼 말"
              value={message}
              placeholder={turns.length === 0 ? "하고 싶은 일을 적어 주세요" : "질문에 답하거나, 초안에서 고칠 점을 적어 주세요"}
              onChange={(event): void => setMessage(event.target.value)}
              onKeyDown={(event): void => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className={own.composerFoot}>
              <span className={own.hint}>{isBusy ? "Claude 가 답하는 중이에요. 한 번에 1분쯤 걸려요." : "Ctrl+Enter 로 보내기"}</span>
              <button type="submit" data-variant="primary" disabled={isBusy || send.isPending || message.trim() === ""}>보내기</button>
            </div>
          </form>
        </section>
        <section className={own.panel} aria-label="이슈 초안">
          <header className={own.panelHead}>
            <h3>이슈 초안</h3>
            <StatusBadge
              tone={ready ? StatusTone.OK : StatusTone.IDLE}
              label={draftTurn === undefined && title === "" && body === ""
                ? "아직 없어요"
                : `완료 기준 ${checklistCount}개${draftTurn === undefined ? "" : ` · ${shortTimeText(draftTurn.at)} 받음`}`}
            />
          </header>
          <div className={own.draft}>
            <label className={styles.field}>
              <span>제목</span>
              <input value={title} placeholder="Claude 가 초안을 쓰면 채워져요" onChange={(event): void => setTitle(event.target.value)} />
            </label>
            <div className={`${styles.field} ${own.bodyField}`}>
              <div className={own.bodyHead}>
                <span id="draft-body-label">본문</span>
                <div className={own.modes} role="group" aria-label="본문 보기 방식">
                  {BODY_MODES.map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      aria-pressed={shownMode === mode.value}
                      disabled={mode.value === BodyMode.PREVIEW && body.trim() === ""}
                      onClick={(): void => setBodyMode(mode.value)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
              <small>직접 고쳐도 돼요. 다음에 보낼 때 고친 초안이 함께 가요.</small>
              {shownMode === BodyMode.PREVIEW
                ? (
                  <div className={own.preview} tabIndex={0} role="region" aria-labelledby="draft-body-label">
                    <MarkdownView text={body} />
                  </div>
                )
                : <MarkdownEditor label="이슈 본문" value={body} onChange={editBody} height="100%" placeholder="Claude 가 초안을 쓰면 채워져요. 직접 써도 돼요." />}
            </div>
          </div>
          <footer className={own.panelFoot}>
            {create.isSuccess
              ? (
                <span className={own.hint} role="status">
                  <Link to={issuePath(create.data.number, "overview")}>#<span className="data">{create.data.number}</span> 이슈</Link>를 만들었어요.
                </span>
              )
              : (
                <span className={own.hint}>
                  {isBusy
                    ? "Claude 가 초안을 고치는 중이에요. 답을 받은 뒤 맡길 수 있어요."
                    : ready ? "맡기면 Claude 가 작업, 테스트, 리뷰까지 이어서 해요." : "본문에 '## 완료 기준' 아래 '- 항목' 이 1개 이상 있어야 맡길 수 있어요."}
                </span>
              )}
            <Link className="button" to={ISSUES_PATH}>취소</Link>
            {/* 만든 뒤에도 켜 두면 한 번 더 눌러 같은 이슈가 또 생긴다 */}
            <button type="button" data-variant="primary" disabled={!ready || isBusy || create.isPending || create.isSuccess} onClick={createIssue}>
              {create.isSuccess ? "맡겼어요" : "이슈로 맡기기"}
            </button>
          </footer>
          {create.isError ? <QueryErrorNotice error={create.error} /> : null}
          {create.isSuccess && !hasClaudeLabel(create.data)
            ? <p role="alert">토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 이 이슈를 맡지 않아요.</p>
            : null}
        </section>
      </div>
    </section>
  );
}

const RECENT_DRAFTS: number = 5;

interface PastThreadsProps {
  readonly current: string;
  readonly runs: readonly WorkflowRun[];
  readonly onOpen: (id: string | null) => void;
}

/** 다듬던 초안 대화 가운데 최근 것입니다. 지우기와 전체 목록은 초안 대화 탭에 있습니다. */
function PastThreads({ current, runs, onOpen }: PastThreadsProps): JSX.Element | null {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetThreads(DRAFT_WORKSPACE);
  if (threadsQuery.isError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }
  const open: DraftSummary[] = summarizeDrafts(threadsQuery.data ?? [], runs, Date.now())
    .filter((summary: DraftSummary) => summary.id !== current && summary.state !== DraftState.FILED);
  if (open.length === 0) {
    return null;
  }
  return (
    <section className={own.past} aria-label="이어 할 대화">
      <header className={own.pastHead}>
        <h4>이어 할 대화</h4>
        <Link to={DRAFTS_PATH}>모두 보기 · 정리 ({open.length})</Link>
      </header>
      <ul>
        {open.slice(0, RECENT_DRAFTS).map((summary: DraftSummary) => (
          <li key={summary.id}>
            <button type="button" className={own.pastOpen} onClick={(): void => onOpen(summary.id)}>
              <strong>{summary.label}</strong>
              <span>
                {DRAFT_STATE_TEXT[summary.state]} · <span className="data-muted">{summary.turns}</span>번 주고받음 · <time className="data-muted" dateTime={summary.lastAt} title={fullTimeText(summary.lastAt)}>{shortTimeText(summary.lastAt)}</time>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UserMessage({ text, at }: { readonly text: string; readonly at: string | null }): JSX.Element {
  return (
    <li className={own.message} data-from="user">
      <span className={own.meta}>나{at === null ? null : <> · <MessageTime at={at} /></>}</span>
      <div className={own.bubble}>{text}</div>
    </li>
  );
}

interface ClaudeMessageProps {
  readonly at: string | null;
  readonly tone?: "danger";
  readonly children: JSX.Element | (JSX.Element | string)[] | string;
}

function ClaudeMessage({ at, tone, children }: ClaudeMessageProps): JSX.Element {
  return (
    <li className={own.message} data-from="claude" data-tone={tone}>
      <span className={own.meta}>Claude{at === null ? null : <> · <MessageTime at={at} /></>}</span>
      <div className={own.bubble}>{children}</div>
    </li>
  );
}

function MessageTime({ at }: { readonly at: string }): JSX.Element {
  return <time dateTime={at} title={fullTimeText(at)}>{shortTimeText(at)}</time>;
}

function Typing({ text }: { readonly text: string }): JSX.Element {
  return (
    <span className={own.typing}>
      <span className={own.dots} aria-hidden="true"><i /><i /><i /></span>
      {text}
    </span>
  );
}

function TurnMessages({ turn, isStopped }: { readonly turn: Turn; readonly isStopped: boolean }): JSX.Element {
  const hasDraft: boolean = draftOfReply(turn.reply) !== null;
  const text: string = chatTextOfReply(turn.reply);
  // 도는 중이면 마지막 활동 한 줄로 무엇을 읽는지 보인다
  const lastActivity: string = turn.activity.trim().split("\n").at(-1) ?? "";
  const liveLogUrl: string | undefined = useGetJobUrl(turn.state === TurnState.RUNNING && !isStopped ? turn.run : null);
  return (
    <>
      <UserMessage text={spokenPart(turn.prompt)} at={turn.at} />
      {isStopped
        ? <ClaudeMessage at={null} tone="danger">실행이 중간에 멈췄어요. 다시 보내 주세요.</ClaudeMessage>
        : turn.state === TurnState.RUNNING
          ? (
            <ClaudeMessage at={null}>
              <Typing text="코드를 읽는 중이에요" />
              {lastActivity === "" ? "" : <code className={own.activity}>{lastActivity}</code>}
              {/* 도는 동안 GitHub 의 잡 화면은 로그를 한 줄씩 바로 보여 준다 */}
              <a className={own.liveLog} href={liveLogUrl} target="_blank" rel="noopener noreferrer">
                실시간 로그 보기(새 탭)
              </a>
            </ClaudeMessage>
          )
          : (
            <ClaudeMessage at={turn.at} tone={turn.state === TurnState.DONE ? undefined : "danger"}>
              {text === "" ? "" : <MarkdownView text={text} compact />}
              {hasDraft ? <span className={own.draftChip}>오른쪽 초안을 고쳤어요</span> : ""}
            </ClaudeMessage>
          )}
    </>
  );
}

// 예전 템플릿을 복사한 저장소는 mode 입력이 없어 GitHub 이 422 로 거절한다
function isOldWorkflow(error: Error): boolean {
  return error instanceof ApiError && error.status === 422 && error.reason.includes("Unexpected inputs");
}
