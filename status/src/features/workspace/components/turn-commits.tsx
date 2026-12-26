import type { JSX } from "react";

import { REPOSITORY } from "@/config/dashboard";
import type { TurnCommit } from "@/types/turn-commit";
import styles from "./turn-item.module.css";

export function TurnCommits({commits}: { commits: readonly TurnCommit[] }): JSX.Element {
  return (
    <div className={styles.commitBlock}>
      <span className={styles.caption}>올린 커밋 {commits.length}개</span>
      <ul className={styles.commits}>
        {commits.map((commit: TurnCommit): JSX.Element => (
          <li key={commit.sha}>
            <a href={`https://github.com/${REPOSITORY}/commit/${commit.sha}`}>{commit.sha.slice(0, 7)}</a>
            <span className={styles.commitMessage}>{commit.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
