import type { ChangeEvent, JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import noticeStyles from "@/components/query/query-notice.module.css";
import { Button } from "@/components/ui/button";
import { StopRunButton } from "@/features/workspace/components/workspace-chat/stop-run-button";
import { type ChatComposer as Composer, useChatComposer } from "@/features/workspace/hooks/use-chat-composer";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Workspace } from "@/types/workspace";
import styles from "./workspace-chat.module.css";

interface ChatComposerProps {
  readonly workspace: Workspace;
  readonly threadId: string;
  // 이 작업 공간에서 도는 실행. 있으면 보내기를 막고 멈추기 버튼을 그린다
  readonly busy: WorkflowRun | null;
  // 보냈지만 실행이 아직 목록에 뜨지 않았다
  readonly isWaitingForRun: boolean;
  readonly onSent: () => void;
}

/** 요청을 적어 Claude 에게 보내는 칸입니다. */
export function ChatComposer({workspace, threadId, busy, isWaitingForRun, onSent}: ChatComposerProps): JSX.Element {
  const composer: Composer = useChatComposer(workspace, threadId, onSent);
  return (
    <form className={styles.composer} onSubmit={composer.submit}>
      <label className="sr-only" htmlFor="workspace-prompt">요청</label>
      <textarea
        id="workspace-prompt"
        required
        rows={3}
        placeholder="무엇을 할까요? 예: README 에 설치 방법을 적어 줘"
        value={composer.prompt}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => composer.changePrompt(event.target.value)}
      />
      <div className={styles.composerFoot}>
        <span className={styles.hint}>
          {busy !== null
            ? <>이 작업의 실행이 끝나야 보낼 수 있어요. <a href={busy.html_url}>GitHub 에서 보기</a></>
            : isWaitingForRun
              ? "실행이 시작되기를 기다려요."
              : "한 번에 몇 분 걸려요."}
        </span>
        {busy === null ? <></> : <StopRunButton run={busy} />}
        <Button type="submit" data-variant="primary" disabled={busy !== null || isWaitingForRun || composer.isSending}>보내기</Button>
      </div>
      {composer.failure.kind === "no-workflow"
        ? (
          <p className={noticeStyles.error} role="alert">
            작업 저장소 기본 브랜치에 .github/workflows/claude-workspace.yml 이 없어요.
            엔진의 template/.github/workflows/claude-workspace.yml 을 복사해 주세요.
          </p>
        )
        : <></>}
      {composer.failure.kind === "other" ? <QueryErrorNotice error={composer.failure.error} /> : <></>}
    </form>
  );
}
