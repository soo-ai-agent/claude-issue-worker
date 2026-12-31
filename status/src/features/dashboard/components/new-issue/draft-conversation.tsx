import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { type UseQueryResult } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState, type JSX, type RefObject } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { DRAFTS_PATH } from "@/config/paths";
import { DraftMessages } from "@/features/dashboard/components/new-issue/draft-messages";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { DRAFT_STATE_TEXT, DraftFilter, filterDrafts, makeDraftSummaries, type DraftSummary } from "@/features/dashboard/utils/draft-threads";
import { RECOMMEND_REQUEST } from "@/features/dashboard/utils/issue-draft";
import { PromptComposer } from "@/features/prompt/components/prompt-composer";
import type { PromptOptions } from "@/features/prompt/types/prompt-options";
import { AgentPart } from "@/features/skills/types/agent-part";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { isNotFound } from "@/lib/error-message";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";
import { useGetWorkspaceRuns } from "@/hooks/use-get-workspace-runs";

const NEAR_BOTTOM_PX: number = 80;
const RECENT_DRAFT_COUNT: number = 5;

interface DraftConversationProps {
  threadId: string;
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  progressText: string | null;
  lostRuns: WorkflowRun[];
  isEmpty: boolean;
  isBusy: boolean;
  message: string;
  onChangeMessage: (message: string) => void;
  onAskRecommend: () => void;
  canSend: boolean;
  onSend: (options: PromptOptions) => void;
  sendError: Error | null;
  threadError: Error | null;
  onOpenThread: (threadId: string) => void;
  onStartThread: () => void;
}

export function DraftConversation(props: DraftConversationProps): JSX.Element {
  const { turnRows, waitingPrompt, progressText, lostRuns, isEmpty }: DraftConversationProps = props;
  const [isAtBottom, setIsAtBottom] = useState<boolean>(true);
  // 효과가 상태를 보게 하면 맨 아래 가까이 갈 때마다 끌려 내려가서 ref 에도 둔다
  const isAtBottomRef: RefObject<boolean> = useRef(true);
  const scrollRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const textareaRef: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement>(null);
  const lastTurn: Turn | undefined = turnRows.at(-1)?.turn;

  useLayoutEffect((): void => {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller !== null && isAtBottomRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [turnRows.length, lastTurn?.state, lastTurn?.activity, waitingPrompt, progressText, lostRuns.length]);

  function saveIsAtBottom(): void {
    const scroller: HTMLDivElement | null = scrollRef.current;
    if (scroller === null) {
      return;
    }
    const hiddenBelow: number = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    isAtBottomRef.current = hiddenBelow < NEAR_BOTTOM_PX;
    setIsAtBottom(isAtBottomRef.current);
  }

  function scrollToBottom(): void {
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }

  function send(options: PromptOptions): void {
    isAtBottomRef.current = true;
    props.onSend(options);
  }

  function fillRecommendRequest(): void {
    props.onAskRecommend();
    textareaRef.current?.focus();
  }
  const hasRecommendRequest: boolean = props.message.trim().startsWith(RECOMMEND_REQUEST);

  return (
    <section className={styles.panel} aria-label="Claude 와 대화">
      <header className={styles.panelHead}>
        <h3>대화</h3>
        {!isEmpty ? <Button onClick={props.onStartThread}>새 대화 시작</Button> : <></>}
      </header>
      <div ref={scrollRef} className={styles.scroll} onScroll={saveIsAtBottom}>
        {isEmpty ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>무엇을 맡길까요?</p>
            {!hasRecommendRequest ? (
              <Button className={styles.recommend} onClick={fillRecommendRequest}>
                무엇을 개발하면 좋을지 추천받기
              </Button>
            ) : (
              <></>
            )}
            <p>보내면 Claude 가 코드와 이슈를 읽고 추천해요. 하나를 골라 초안을 받고 이슈로 맡겨요.</p>
            <PastDrafts currentThreadId={props.threadId} onOpenThread={props.onOpenThread} />
          </div>
        ) : (
          <DraftMessages turnRows={turnRows} waitingPrompt={waitingPrompt} progressText={progressText} lostRuns={lostRuns} />
        )}
      </div>
      {!isAtBottom ? (
        <Button className={styles.toBottom} onClick={scrollToBottom}>
          최신 메시지로 ↓
        </Button>
      ) : (
        <></>
      )}
      <div className={styles.composer}>
        {props.sendError !== null ? <SendError error={props.sendError} /> : <></>}
        {props.threadError !== null ? <QueryErrorNotice error={props.threadError} /> : <></>}
        <PromptComposer
          part={AgentPart.ISSUE}
          fieldRef={textareaRef}
          rows={2}
          autoFocus={hasRecommendRequest}
          label="Claude 에게 보낼 말"
          isLabelHidden
          value={props.message}
          onChange={props.onChangeMessage}
          placeholder={turnRows.length === 0 ? "하고 싶은 일을 적어 주세요" : "질문에 답하거나, 초안에서 고칠 점을 적어 주세요"}
          hint={props.isBusy ? "이번 답이 끝나면 다음 말을 보낼 수 있어요." : undefined}
          canSend={props.canSend}
          onSend={send}
          onClear={isEmpty ? doNothing : props.onStartThread}
        />
      </div>
    </section>
  );
}

function doNothing(): void {}

interface PastDraftsProps {
  currentThreadId: string;
  onOpenThread: (threadId: string) => void;
}

function PastDrafts({ currentThreadId, onOpenThread }: PastDraftsProps): JSX.Element {
  const threadsQuery: UseQueryResult<Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useGetWorkspaceRuns();
  if (threadsQuery.isLoadingError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }

  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], threadsQuery.dataUpdatedAt);
  const openDrafts: DraftSummary[] = filterDrafts(allDrafts, DraftFilter.OPEN);
  const pastDrafts: DraftSummary[] = openDrafts.filter((draft: DraftSummary): boolean => draft.id !== currentThreadId);
  if (pastDrafts.length === 0) {
    return <></>;
  }
  return (
    <section className={styles.past} aria-label="이어 할 대화">
      <header className={styles.pastHead}>
        <h4>이어 할 대화</h4>
        <Link to={DRAFTS_PATH}>모두 보기 ({pastDrafts.length})</Link>
      </header>
      <RefetchFailure isRefetchError={threadsQuery.isRefetchError} />
      <ul>
        {pastDrafts.slice(0, RECENT_DRAFT_COUNT).map(
          (draft: DraftSummary): JSX.Element => (
            <li key={draft.id}>
              <Button className={styles.pastOpen} onClick={(): void => onOpenThread(draft.id)}>
                <strong>{draft.label}</strong>
                <span>
                  {DRAFT_STATE_TEXT[draft.state]} · <span className={baseStyles.dataMuted}>{draft.turnCount}</span>번 주고받음 ·{" "}
                  <time className={baseStyles.dataMuted} dateTime={draft.lastAt} title={getFullTimeText(draft.lastAt)}>
                    {getShortTimeText(draft.lastAt)}
                  </time>
                </span>
              </Button>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function SendError({ error }: { error: Error }): JSX.Element {
  // 대화를 돌리는 파일이 없는 저장소에 보내면 GitHub 은 404 로 답한다
  if (isNotFound(error)) {
    return <EngineMissingNotice>새 이슈의 대화는 「새 이슈 대화」 자동화로 돌아요. 그동안 「이슈 초안」 칸에 직접 써서 맡길 수 있어요.</EngineMissingNotice>;
  }
  return <QueryErrorNotice error={error} />;
}
