import type { JSX } from "react";
import { Link } from "react-router-dom";

import styles from "./issue-link.module.css";

interface IssueLinkProps {
  readonly number: number;
  readonly title: string | null;
  readonly to: string;
  readonly label?: string;
  readonly oneLine?: boolean;
}

export function IssueLink({ number, title, to, label, oneLine }: IssueLinkProps): JSX.Element {
  return (
    <Link className={styles.issue} to={to} aria-label={label} title={oneLine ? title ?? undefined : undefined}>
      <span className={styles.issueNumber}>이슈 <span className="data">#{number}</span></span>
      {title === null ? null : <span className={`data ${oneLine ? styles.oneLine : ""}`}>{title}</span>}
    </Link>
  );
}
