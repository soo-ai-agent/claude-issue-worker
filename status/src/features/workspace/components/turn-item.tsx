import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY, runUrl } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/workspace/hooks/use-get-job-url";
import { FullLogDetails } from "@/features/workspace/components/full-log-details";
import type { Turn } from "@/types/turn";
import type { TurnCommit } from "@/types/turn-commit";
import { TurnState } from "@/types/turn-state";
import { turnMarkdown } from "@/features/workspace/utils/workspace";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./turn-item.module.css";

interface StateView {
  readonly tone: StatusTone;
  readonly label: string;
}

const STATE_VIEW: Record<TurnState, StateView> = {
  [TurnState.RUNNING]: { tone: StatusTone.RUNNING, label: "하는 중" },
  [TurnState.DONE]: { tone: StatusTone.DONE, label: "끝남" },
  [TurnState.FAILED]: { tone: StatusTone.FAILED, label: "실패" },
  [TurnState.LIMITED]: { tone: StatusTone.WAITING, label: "사용량 한도" },
};

interface TurnItemProps {
  readonly turn: Turn;
  readonly workspaceName: string;
  readonly threadId: string;
  // 「하는 중」으로 남았지만 실행은 끝났다. 취소나 시간 초과로 마지막 기록을 못 남겼다
  readonly isStopped: boolean;
}

const STOPPED_VIEW: StateView = { tone: StatusTone.FAILED, label: "멈춤" };

/** 대화의 차례 하나입니다. 사람의 요청과 Claude 의 답, 올린 커밋, 한 일을 그려요. */
export function TurnItem({turn, workspaceName, threadId, isStopped}: TurnItemProps): JSX.Element {
  const view: StateView = isStopped ? STOPPED_VIEW : STATE_VIEW[turn.state];
  const isRunning: boolean = turn.state === TurnState.RUNNING && !isStopped;
  const liveLogUrl: string | undefined = useGetJobUrl(isRunning ? turn.run : null);
  return (
    <li className={styles.turn}>
      <div className={styles.prompt}>
        {/* 요청과 답은 마크다운으로 쓰인다. 제목, 목록, 코드가 글자로 보이지 않게 그린다 */}
        <div className={styles.text}><MarkdownView text={turnMarkdown(turn.prompt)} compact /></div>
        <time className={styles.when} dateTime={turn.at} title={fullTimeText(turn.at)}>{shortTimeText(turn.at)}</time>
      </div>
      <div className={styles.reply}>
        <div className={styles.replyHead}>
          <span className={styles.who}>Claude</span>
          <StatusBadge tone={view.tone} label={view.label} />
          {/* 도는 동안 GitHub 의 잡 화면은 로그를 한 줄씩 바로 보여 준다 */}
          <a className={styles.run} href={liveLogUrl ?? runUrl(turn.run)} target="_blank" rel="noopener noreferrer">
            {isRunning ? "실시간 로그 보기(새 탭)" : "GitHub 에서 보기(새 탭)"}
          </a>
        </div>
        {isRunning
          ? <p className={styles.waiting}>Claude 가 일하는 중이에요. 끝나면 답이 여기에 와요.</p>
          : <></>}
        {isStopped
          ? <p className={styles.waiting}>답을 남기지 못하고 끝났어요. 취소됐거나 시간이 다 됐을 수 있어요.</p>
          : <></>}
        {turn.state === TurnState.RUNNING || turn.reply.trim() === ""
          ? <></>
          : <div className={styles.text}><MarkdownView text={turnMarkdown(turn.reply)} compact /></div>}
        {turn.commits.length === 0
          ? <></>
          : (
            <div className={styles.commitBlock}>
              <span className={styles.caption}>올린 커밋 {turn.commits.length}개</span>
              <ul className={styles.commits}>
                {turn.commits.map((commit: TurnCommit): JSX.Element => (
                  <li key={commit.sha}>
                    <a href={`https://github.com/${REPOSITORY}/commit/${commit.sha}`}>{commit.sha.slice(0, 7)}</a>
                    <span className={styles.commitMessage}>{commit.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        {turn.activity === ""
          ? <></>
          : (
            // 도는 동안은 펼쳐 두어 지금 하는 일을 바로 보게 한다
            <details className={styles.activity} open={isRunning}>
              <summary>{isRunning ? "지금 하는 일" : "한 일 요약"}</summary>
              <pre>{turn.activity}</pre>
            </details>
          )}
        {isRunning
          ? <></>
          : <FullLogDetails workspaceName={workspaceName} threadId={threadId} run={turn.run} />}
      </div>
    </li>
  );
}
