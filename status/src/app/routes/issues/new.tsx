import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { hasClaudeLabel } from "@/api/issue";
import { askIssueAgent, type ChatTurn, fetchIssueAgentContext, issueAgentQueryKeys } from "@/api/issue-agent";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useCreateIssue } from "@/features/dashboard/hooks/use-create-issue";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { chatTextOfReply, draftOfReply, type IssueDraft } from "@/features/dashboard/utils/issue-draft";
import { loadAnthropicKey, removeAnthropicKey, saveAnthropicKey } from "@/lib/anthropic-key";
import type { NewIssue } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/app/routes/form.module.css";
import own from "@styles/app/routes/issues/new.module.css";

export function NewIssueRoute(): JSX.Element {
  const [key, setKey] = useState<string>(loadAnthropicKey);
  const [keyInput, setKeyInput] = useState<string>("");
  const [turns, setTurns] = useState<readonly ChatTurn[]>([]);
  const [message, setMessage] = useState<string>("");
  // 사람이 직접 고칠 수 있게 초안은 입력 칸의 값으로 둔다. 새 초안이 오면 덮어쓴다
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");

  const context: UseQueryResult<string> = useQuery({ queryKey: issueAgentQueryKeys.context, queryFn: fetchIssueAgentContext, staleTime: Infinity });
  const ask: UseMutationResult<string, Error, readonly ChatTurn[]> = useMutation({
    mutationFn: (sent: readonly ChatTurn[]): Promise<string> => askIssueAgent(key, context.data ?? "", sent),
    onSuccess: (reply: string, sent: readonly ChatTurn[]): void => {
      setTurns([...sent, { role: "assistant", text: reply }]);
      const draft: IssueDraft | null = draftOfReply(reply);
      if (draft !== null) {
        setTitle(draft.title);
        setBody(draft.body);
      }
    },
  });
  const create: UseMutationResult<Issue, Error, NewIssue> = useCreateIssue();
  const ready: boolean = title.trim() !== "" && doneChecklist(body).length > 0;

  function storeKey(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saveAnthropicKey(keyInput.trim());
    setKey(keyInput.trim());
    setKeyInput("");
  }

  function forgetKey(): void {
    removeAnthropicKey();
    setKey("");
  }

  function send(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (message.trim() === "" || ask.isPending) {
      return;
    }
    const sent: readonly ChatTurn[] = [...turns, { role: "user", text: message.trim() }];
    setTurns(sent);
    setMessage("");
    ask.mutate(sent);
  }

  return (
    <section>
      <PageHeader
        title="새 이슈"
        description="하고 싶은 일을 대충 적으면 에이전트가 되묻고 초안을 써요. 대화로 다듬은 뒤 맡기세요."
      >
        {null}
      </PageHeader>
      {key === ""
        ? (
          <form className={styles.form} onSubmit={storeKey}>
            <label className={styles.field}>
              <span>Anthropic API 키 <small>이 브라우저에만 저장되고 api.anthropic.com 으로만 가요. 저장소나 GitHub 에는 올라가지 않아요. 공용 PC 에서는 쓰지 말고, 사용 한도를 건 키를 쓰세요.</small></span>
              <input type="password" required autoComplete="off" value={keyInput} placeholder="sk-ant-..." onChange={(event): void => setKeyInput(event.target.value)} />
            </label>
            <div className={styles.actions}>
              <button type="submit" data-variant="primary">저장</button>
            </div>
          </form>
        )
        : (
          <div className={own.layout}>
            <div className={own.chat}>
              <ol className={own.turns} aria-live="polite">
                {turns.length === 0 ? <li className={own.hint}>예: "원화 금액을 1,234원처럼 보여 주는 함수가 필요해요"</li> : null}
                {turns.map((turn: ChatTurn, index: number) => (
                  <li key={index} className={turn.role === "user" ? own.user : own.agent}>
                    {turn.role === "user" ? turn.text : chatTextOfReply(turn.text)}
                  </li>
                ))}
                {ask.isPending ? <li className={own.agent}>생각하는 중…</li> : null}
              </ol>
              {ask.isError ? <QueryErrorNotice error={ask.error} /> : null}
              {context.isError ? <p role="alert">저장소 글을 못 읽어 README 없이 대화해요.</p> : null}
              <form className={own.composer} onSubmit={send}>
                <textarea
                  rows={3}
                  aria-label="에이전트에게 보낼 말"
                  value={message}
                  placeholder="하고 싶은 일, 또는 초안에서 고칠 점"
                  onChange={(event): void => setMessage(event.target.value)}
                  onKeyDown={(event): void => {
                    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <div className={own.composerActions}>
                  <button type="button" onClick={forgetKey}>키 지우기</button>
                  <button type="submit" data-variant="primary" disabled={ask.isPending || context.isPending}>보내기</button>
                </div>
              </form>
            </div>
            <div className={styles.form}>
              <label className={styles.field}>
                <span>제목</span>
                <input value={title} placeholder="에이전트가 초안을 쓰면 채워져요" onChange={(event): void => setTitle(event.target.value)} />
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
        )}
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
