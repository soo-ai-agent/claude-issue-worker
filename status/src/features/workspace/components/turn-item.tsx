import type { JSX } from "react";

import { FullLogView } from "@/features/workspace/components/full-log-view";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { type Turn, type TurnCommit, TurnState } from "@/features/workspace/types/workspace";
import { StatusTone } from "@/types/status-tone";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/features/workspace/components/turn-item.module.css";

const STATE_VIEW: Record<TurnState, { tone: StatusTone; label: string }> = {
  [TurnState.RUNNING]: { tone: StatusTone.RUNNING, label: "하는 중" },
  [TurnState.DONE]: { tone: StatusTone.DONE, label: "끝남" },
  [TurnState.FAILED]: { tone: StatusTone.FAILED, label: "실패" },
  [TurnState.LIMITED]: { tone: StatusTone.WAITING, label: "사용량 한도" },
};

interface TurnItemProps {
  readonly turn: Turn;
  readonly workspaceName: string;
  readonly threadId: string;
}

export function TurnItem({ turn, workspaceName, threadId }: TurnItemProps): JSX.Element {
  const view: { tone: StatusTone; label: string } = STATE_VIEW[turn.state];
  return (
    <li className={styles.turn}>
      <div className={styles.prompt}>
        <p className={styles.text}>{turn.prompt}</p>
        <span className={styles.when}>{dayText(turn.at)} {clockText(turn.at)}</span>
      </div>
      <div className={styles.reply}>
        <div className={styles.replyHead}>
          <span className={styles.who}>Claude</span>
          <StatusBadge tone={view.tone} label={view.label} />
          <a className={styles.run} href={`https://github.com/${REPOSITORY}/actions/runs/${turn.run}`}>실행 보기</a>
        </div>
        {turn.state === TurnState.RUNNING
          ? <p className={styles.waiting}>Claude 가 일하는 중이에요. 아래 터미널은 10초쯤마다 바뀌고, 끝나면 답이 여기에 와요.</p>
          : <p className={styles.text}>{turn.reply}</p>}
        {turn.commits.length === 0
          ? null
          : (
            <ul className={styles.commits}>
              {turn.commits.map((commit: TurnCommit) => (
                <li key={commit.sha}>
                  <a href={`https://github.com/${REPOSITORY}/commit/${commit.sha}`}>{commit.sha.slice(0, 7)}</a> {commit.message}
                </li>
              ))}
            </ul>
          )}
        {turn.activity === ""
          ? null
          : (
            // 도는 동안은 펼쳐 두어 지금 하는 일을 바로 보게 한다
            <details className={styles.activity} open={turn.state === TurnState.RUNNING}>
              <summary>{turn.state === TurnState.RUNNING ? "터미널 — 지금 하는 일" : "활동 보기"}</summary>
              <pre>{turn.activity}</pre>
            </details>
          )}
        {turn.state === TurnState.RUNNING
          ? null
          : <FullLogView workspaceName={workspaceName} threadId={threadId} run={turn.run} />}
      </div>
    </li>
  );
}
