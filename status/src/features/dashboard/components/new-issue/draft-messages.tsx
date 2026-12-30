// 주고받은 말풍선들. 끝난 말 다음에, 아직 답이 오지 않은 말과 답 없이 끝난 실행을 붙인다
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";
import type { DraftTurnRow } from "@/features/dashboard/types";
import {
  findDraftInReply,
  removeAttachments,
  removeDraftFromReply,
} from "@/features/dashboard/utils/issue-draft";
import { describeOptions, readPromptOptions } from "@/features/prompt/utils/prompt-options";
import { jobUrlOptions } from "@/lib/github/issue";
import type { WorkflowRun } from "@/types/github";
import { type Turn, TurnState } from "@/types/shared";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

interface DraftMessagesProps {
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  isQueued: boolean;
  lostRuns: WorkflowRun[];
}

export function DraftMessages({ turnRows, waitingPrompt, isQueued, lostRuns }: DraftMessagesProps) {
  return (
    <ol className={styles.messages} aria-live="polite">
      {turnRows.map((row) => (
        <TurnMessages key={row.turn.run} turn={row.turn} isStopped={row.isStopped} />
      ))}
      {waitingPrompt !== null && (
        <>
          <UserMessage text={waitingPrompt} at={null} choice="" />
          <ClaudeMessage at={null}>
            <Typing text="Claude 를 깨우는 중이에요. 30초쯤 걸려요." />
          </ClaudeMessage>
        </>
      )}
      {isQueued && (
        <ClaudeMessage at={null}>
          <Typing text="Claude 가 일어나는 중이에요." />
        </ClaudeMessage>
      )}
      {lostRuns.map((run) => (
        <ClaudeMessage key={run.id} at={null} tone="danger">
          실행이 답을 남기지 못하고 끝났어요. 다시 보내 주세요.{" "}
          <a href={run.html_url}>GitHub 에서 보기</a>
        </ClaudeMessage>
      ))}
    </ol>
  );
}

// 내가 한 말 하나와 그에 대한 Claude 의 답
function TurnMessages({ turn, isStopped }: { turn: Turn; isStopped: boolean }) {
  return (
    <>
      <UserMessage
        text={removeAttachments(turn.prompt)}
        at={turn.at}
        choice={describeOptions(readPromptOptions(turn.prompt).options)}
      />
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

function ClaudeAnswer({ turn }: { turn: Turn }) {
  const isRunning = turn.state === TurnState.RUNNING;
  const jobUrlQuery = useQuery(jobUrlOptions(isRunning ? turn.run : null));

  if (isRunning) {
    const lastActivity = turn.activity.trim().split("\n").at(-1);
    return (
      <ClaudeMessage at={null}>
        <Typing text="코드를 읽는 중이에요" />
        {lastActivity !== "" && <code className={styles.activity}>{lastActivity}</code>}
        <a
          className={styles.liveLog}
          href={jobUrlQuery.data ?? getRunUrl(turn.run)}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub 에서 실시간 로그 보기(새 탭)
        </a>
      </ClaudeMessage>
    );
  }

  // 답에 든 초안은 「이슈 초안」 칸에 보이므로 말풍선에서는 뺀다
  const reply = removeDraftFromReply(turn.reply);
  const hasDraft = findDraftInReply(turn.reply) !== null;
  return (
    <ClaudeMessage at={turn.at} tone={turn.state === TurnState.DONE ? undefined : "danger"}>
      {reply !== "" && <MarkdownView text={reply} compact />}
      {hasDraft && <span className={styles.draftChip}>이슈 초안을 고쳤어요</span>}
    </ClaudeMessage>
  );
}

interface UserMessageProps {
  text: string;
  at: string | null;
  // 그 말에 고른 모델과 노력, 스킬. 고르지 않았으면 빈 글
  choice: string;
}

function UserMessage({ text, at, choice }: UserMessageProps) {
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

function ClaudeMessage({ at, tone, children }: ClaudeMessageProps) {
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

// 말한 사람 이름 뒤에 붙는 시각. 아직 기록되지 않은 말은 시각이 없다
function MessageTime({ at }: { at: string | null }) {
  if (at === null) {
    return null;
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

function Typing({ text }: { text: string }) {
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
