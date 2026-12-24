import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/dashboard";
import type { Commit } from "@/types/github";
import styles from "@styles/features/dashboard/components/commit-item.module.css";

/** 커밋 한 줄입니다. 「변경 보기」는 그 이슈(issueNumber)의 커밋 페이지로 가요. */
export function CommitItem({ commit, issueNumber }: { readonly commit: Commit; readonly issueNumber: number }): JSX.Element {
  const subject: string = commit.commit.message.split("\n")[0];
  return (
    <div className={styles.commit}>
      <a className={styles.sha} href={commit.html_url} title="GitHub 에서 커밋 보기"><code>{commit.sha.slice(0, 7)}</code></a>
      <span className={styles.message}>{subject}</span>
      <Link className={styles.page} to={issuePath(issueNumber, `commits/${commit.sha}`)} aria-label={`변경 보기: ${subject}`}>
        변경 보기
      </Link>
    </div>
  );
}
