import type { JSX } from "react";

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

export function TurnItem({ turn }: { turn: Turn }): JSX.Element {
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
          ? <p className={styles.waiting}>Claude 가 일하는 중이에요. 끝나면 답이 여기에 와요.</p>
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
            <details className={styles.activity}>
              <summary>활동 보기</summary>
              <pre>{turn.activity}</pre>
            </details>
          )}
      </div>
    </li>
  );
}
