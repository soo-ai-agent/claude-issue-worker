// 대화 한 차례. 사람이 보낸 요청 아래에 Claude 의 답, 올린 커밋, 실행 기록을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunUrl, REPOSITORY } from "@/config/dashboard";
import { LogBody } from "@/features/workspace/components/full-log-view";
import { makeTurnMarkdown } from "@/features/workspace/utils/workspace";
import { jobUrlOptions } from "@/lib/github/issue";
import { fullLogOptions } from "@/lib/github/workspace";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import logStyles from "./full-log-view.module.css";
import { describeOptions, readPromptOptions } from "@/features/prompt/utils/prompt-options";
import styles from "./turn-item.module.css";
import { StatusTone, type Turn, type TurnCommit, TurnState } from "@/types/shared";

interface Badge {
  tone: StatusTone;
  label: string;
}

const STATE_BADGES: Record<TurnState, Badge> = {
  [TurnState.RUNNING]: { tone: StatusTone.RUNNING, label: "하는 중" },
  [TurnState.DONE]: { tone: StatusTone.DONE, label: "끝남" },
  [TurnState.FAILED]: { tone: StatusTone.FAILED, label: "실패" },
  [TurnState.LIMITED]: { tone: StatusTone.WAITING, label: "사용량 한도" },
};

const STOPPED_BADGE: Badge = { tone: StatusTone.FAILED, label: "멈춤" };

interface TurnItemProps {
  turn: Turn;
  workspaceName: string;
  threadId: string;
  // 기록에는 「하는 중」인데 실행은 이미 끝난 차례
  isStopped: boolean;
}

export function TurnItem({ turn, workspaceName, threadId, isStopped }: TurnItemProps) {
  const badge = isStopped ? STOPPED_BADGE : STATE_BADGES[turn.state];
  const isRunning = turn.state === TurnState.RUNNING && !isStopped;
  const sent = readPromptOptions(turn.prompt);
  const choice = describeOptions(sent.options);
  const hasReply = turn.state !== TurnState.RUNNING && turn.reply.trim() !== "";
  // 하는 중에는 로그가 바로 보이는 주소를 물어 두고, 아직 모르면 실행 주소를 쓴다
  const jobUrlQuery = useQuery(jobUrlOptions(isRunning ? turn.run : null));
  const runUrl = jobUrlQuery.data ?? getRunUrl(turn.run);
  return (
    <li className={styles.turn}>
      <div className={styles.prompt}>
        <div className={styles.text}>
          <MarkdownView text={makeTurnMarkdown(sent.text)} compact />
        </div>
        <time className={styles.when} dateTime={turn.at} title={getFullTimeText(turn.at)}>
          {getShortTimeText(turn.at)}
          {choice !== "" && ` · ${choice}`}
        </time>
      </div>
      <div className={styles.reply}>
        <div className={styles.replyHead}>
          <span className={styles.who}>Claude</span>
          <StatusBadge tone={badge.tone} label={badge.label} />
          <a className={styles.run} href={runUrl} target="_blank" rel="noopener noreferrer">
            {isRunning ? "GitHub 에서 실시간 로그 보기(새 탭)" : "GitHub 에서 보기(새 탭)"}
          </a>
        </div>
        {isRunning && (
          <p className={styles.waiting}>Claude 가 일하는 중이에요. 끝나면 답이 여기에 와요.</p>
        )}
        {isStopped && (
          <p className={styles.waiting}>
            답을 남기지 못하고 끝났어요. 취소됐거나 시간이 다 됐을 수 있어요.
          </p>
        )}
        {hasReply && (
          <div className={styles.text}>
            <MarkdownView text={makeTurnMarkdown(turn.reply)} compact />
          </div>
        )}
        {turn.commits.length > 0 && <TurnCommits commits={turn.commits} />}
        {turn.activity !== "" && (
          <details className={styles.activity} open={isRunning}>
            <summary>{isRunning ? "지금 하는 일" : "한 일 요약"}</summary>
            <pre>{turn.activity}</pre>
          </details>
        )}
        {!isRunning && <FullLog workspaceName={workspaceName} threadId={threadId} run={turn.run} />}
      </div>
    </li>
  );
}

function TurnCommits({ commits }: { commits: TurnCommit[] }) {
  return (
    <div className={styles.commitBlock}>
      <span className={styles.caption}>올린 커밋 {commits.length}개</span>
      <ul className={styles.commits}>
        {commits.map((commit) => (
          <li key={commit.sha}>
            <a href={`https://github.com/${REPOSITORY}/commit/${commit.sha}`}>
              {commit.sha.slice(0, 7)}
            </a>
            <span className={styles.commitMessage}>{commit.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface FullLogProps {
  workspaceName: string;
  threadId: string;
  run: number;
}

// 기록은 펼쳤을 때 처음 받는다
function FullLog({ workspaceName, threadId, run }: FullLogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const logQuery = useQuery(fullLogOptions(workspaceName, threadId, run, isOpen));
  return (
    <details className={logStyles.log} onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>전체 기록</summary>
      {isOpen && logQuery.isPending && <p className={logStyles.note}>불러오는 중…</p>}
      {logQuery.isError && (
        <p className={logStyles.note} data-error="true">
          기록을 불러오지 못했어요.
        </p>
      )}
      {logQuery.data !== undefined && <LogBody text={logQuery.data} />}
    </details>
  );
}
