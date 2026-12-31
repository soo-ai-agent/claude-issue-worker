import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode, JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import type { DraftTurnRow } from "@/features/dashboard/types/draft-turn-row";
import { findDraftInReply, removeAttachments, removeDraftFromReply } from "@/features/dashboard/utils/issue-draft";
import { makeOptionsText, readPromptOptions } from "@/features/prompt/utils/prompt-options";
import { jobUrlOptions } from "@/lib/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

interface DraftMessagesProps {
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  progressText: string | null;
  lostRuns: WorkflowRun[];
}

export function DraftMessages({ turnRows, waitingPrompt, progressText, lostRuns }: DraftMessagesProps): JSX.Element {
  return (
    <ol className={styles.messages} aria-live="polite">
      {turnRows.map(
        (row: DraftTurnRow): JSX.Element => (
          <TurnMessages key={row.turn.run} turn={row.turn} isStopped={row.isStopped} />
        ),
      )}
      {waitingPrompt !== null ? <UserMessage text={waitingPrompt} at={null} choice="" /> : <></>}
      {progressText !== null ? (
        <ClaudeMessage at={null}>
          <Typing text={progressText} />
        </ClaudeMessage>
      ) : (
        <></>
      )}
      {lostRuns.map(
        (run: WorkflowRun): JSX.Element => (
          <ClaudeMessage key={run.id} at={null} tone="danger">
            실행이 답을 남기지 못하고 끝났어요. 다시 보내 주세요. <a href={run.html_url}>GitHub 에서 보기</a>
          </ClaudeMessage>
        ),
      )}
    </ol>
  );
}

function TurnMessages({ turn, isStopped }: { turn: Turn; isStopped: boolean }): JSX.Element {
  return (
    <>
      <UserMessage text={removeAttachments(turn.prompt)} at={turn.at} choice={makeOptionsText(readPromptOptions(turn.prompt).options)} />
      {isStopped ? (
        <ClaudeMessage at={null} tone="danger">
          실행이 중간에 멈췄어요. 다시 보내 주세요.
        </ClaudeMessage>
      ) : (
        <ClaudeAnswer turn={turn} />
      )}
    </>
  );
}

function ClaudeAnswer({ turn }: { turn: Turn }): JSX.Element {
  const isRunning: boolean = turn.state === TurnState.RUNNING;
  const jobUrlQuery: UseQueryResult<string, Error> = useQuery(jobUrlOptions(isRunning ? turn.run : null));

  if (isRunning) {
    const lastActivity: string | undefined = turn.activity.trim().split("\n").at(-1);
    return (
      <ClaudeMessage at={null}>
        <Typing text="4/4 단계 · Claude 가 코드를 읽고 답을 쓰는 중이에요. 몇 분 걸려요." />
        {lastActivity !== "" ? <code className={styles.activity}>{lastActivity}</code> : <></>}
        <a className={styles.liveLog} href={jobUrlQuery.data ?? getRunUrl(turn.run)} target="_blank" rel="noopener noreferrer">
          GitHub 에서 실시간 로그 보기(새 탭)
        </a>
      </ClaudeMessage>
    );
  }

  const reply: string = removeDraftFromReply(turn.reply);
  const hasDraft: boolean = findDraftInReply(turn.reply) !== null;
  return (
    <ClaudeMessage at={turn.at} tone={turn.state === TurnState.DONE ? undefined : "danger"}>
      {reply !== "" ? <MarkdownView text={reply} compact /> : <></>}
      {hasDraft ? <span className={styles.draftChip}>이슈 초안을 고쳤어요</span> : <></>}
    </ClaudeMessage>
  );
}

interface UserMessageProps {
  text: string;
  at: string | null;
  choice: string;
}

function UserMessage({ text, at, choice }: UserMessageProps): JSX.Element {
  return (
    <li className={styles.message} data-from="user">
      <span className={styles.meta}>
        나<MessageTime at={at} />
        {choice !== "" && ` · ${choice}`}
      </span>
      <div className={styles.bubble}>{text}</div>
    </li>
  );
}

interface ClaudeMessageProps {
  at: string | null;
  tone?: "danger";
  children: ReactNode;
}

function ClaudeMessage({ at, tone, children }: ClaudeMessageProps): JSX.Element {
  return (
    <li className={styles.message} data-from="claude" data-tone={tone}>
      <span className={styles.meta}>
        Claude
        <MessageTime at={at} />
      </span>
      <div className={styles.bubble}>{children}</div>
    </li>
  );
}

function MessageTime({ at }: { at: string | null }): JSX.Element {
  if (at === null) {
    return <></>;
  }
  return (
    <>
      {" "}
      ·{" "}
      <time dateTime={at} title={getFullTimeText(at)}>
        {getShortTimeText(at)}
      </time>
    </>
  );
}

function Typing({ text }: { text: string }): JSX.Element {
  return (
    <span className={styles.typing}>
      <span className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {text}
    </span>
  );
}
