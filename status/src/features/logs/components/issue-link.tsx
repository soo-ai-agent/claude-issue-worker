import type { JSX } from "react";
import { Link } from "react-router-dom";

import styles from "./issue-link.module.css";

interface IssueLinkProps {
  number: number;
  title: string | undefined;
  to: string;
  label?: string;
  isOneLine?: boolean;
}

export function IssueLink({ number, title, to, label, isOneLine }: IssueLinkProps): JSX.Element {
  return (
    <Link className={styles.issue} to={to} aria-label={label} title={isOneLine ? title : undefined}>
      <span className={styles.issueNumber}>
        이슈 <span className="data">#{number}</span>
      </span>
      {title !== undefined ? <span className={`data ${isOneLine ? styles.oneLine : ""}`}>{title}</span> : <></>}
    </Link>
  );
}
