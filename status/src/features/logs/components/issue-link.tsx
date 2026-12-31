import type { JSX } from "react";
import { Link } from "react-router";

import styles from "./issue-link.module.css";
import baseStyles from "@/components/ui/base.module.css";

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
        이슈 <span className={baseStyles.data}>#{number}</span>
      </span>
      {title !== undefined ? <span className={`${baseStyles.data} ${isOneLine ? styles.oneLine : ""}`}>{title}</span> : <></>}
    </Link>
  );
}
