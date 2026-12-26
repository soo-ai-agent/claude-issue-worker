import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { TurnItem } from "@/features/workspace/components/turn-item";
import { ChatComposer } from "@/features/workspace/components/workspace-chat/chat-composer";
import { ThreadList } from "@/features/workspace/components/workspace-chat/thread-list";
import { type TurnRow, useWorkspaceChat, type WorkspaceChatView } from "@/features/workspace/hooks/use-workspace-chat";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Workspace } from "@/types/workspace";
import { statusOfRun } from "@/utils/run-status";
import styles from "./workspace-chat.module.css";

/** 작업 공간의 「대화」 탭입니다. 왼쪽에 지난 대화, 오른쪽에 고른 대화의 차례와 보내는 칸을 그려요. */
export function WorkspaceChat({workspace}: { workspace: Workspace }): JSX.Element {
  const view: WorkspaceChatView = useWorkspaceChat(workspace);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <div className={styles.columns}>
      <ThreadList threads={view.threads} threadId={view.threadId} onSelect={view.selectThread} onStart={view.startThread} />
      <section className={styles.conversation} aria-label="대화">
        <RefetchFailure isRefetchError={view.isRefetchError} />
        {view.isNewThread
          ? <EmptyState title="새 대화예요." description="아래 칸에 할 일을 적어 보내 주세요." />
          : <></>}
        {view.turnRows.length === 0
          ? <></>
          : (
            <ol className={styles.turns}>
              {view.turnRows.map((row: TurnRow): JSX.Element => (
                <TurnItem key={row.turn.run} turn={row.turn} workspaceName={workspace.name} threadId={view.threadId} isStopped={row.isStopped} />
              ))}
            </ol>
          )}
        {/* 역할이 첫 기록을 남기기 전에 멈추면 대화 파일에 흔적이 없어 실행으로 보여 준다 */}
        {view.lostRuns.map((run: WorkflowRun): JSX.Element => (
          <p key={run.id} className={styles.empty}>
            보낸 요청 하나가 대화를 남기지 못하고 끝났어요 ({statusOfRun(run).label}). <a href={run.html_url}>GitHub 에서 보기</a>
          </p>
        ))}
        {view.isQueuedHere ? <p className={styles.empty}>보냈어요. 실행이 시작되면 요청이 여기에 보여요.</p> : <></>}
        <ChatComposer workspace={workspace} threadId={view.threadId} busy={view.busy} isWaitingForRun={view.isWaitingForRun} onSent={view.markSent} />
      </section>
    </div>
  );
}
