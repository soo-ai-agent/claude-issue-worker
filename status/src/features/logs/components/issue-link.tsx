import { Link } from "react-router-dom";

import styles from "./issue-link.module.css";

interface IssueLinkProps {
  number: number;
  title: string | null;
  to: string;
  label?: string;
  oneLine?: boolean;
}

export function IssueLink({ number, title, to, label, oneLine }: IssueLinkProps) {
  return (
    <Link
      className={styles.issue}
      to={to}
      aria-label={label}
      title={oneLine ? (title ?? undefined) : undefined}
    >
      <span className={styles.issueNumber}>
        이슈 <span className="data">#{number}</span>
      </span>
      {title === null ? null : (
        <span className={`data ${oneLine ? styles.oneLine : ""}`}>{title}</span>
      )}
    </Link>
  );
}
