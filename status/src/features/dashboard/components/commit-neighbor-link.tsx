import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/paths";
import { subjectOfCommit } from "@/features/dashboard/utils/commits";
import type { Commit } from "@/types/github/commit";
import styles from "@/features/dashboard/components/commit-page.module.css";

export interface CommitNeighborLinkProps {
  readonly issueNumber: number;
  // 이전이나 다음 커밋. 없으면 null 이고 자리만 채운다
  readonly neighbor: Commit | null;
  readonly label: string;
}

/** 이전 커밋이나 다음 커밋으로 가는 링크입니다. */
export function CommitNeighborLink({ issueNumber, neighbor, label }: CommitNeighborLinkProps): JSX.Element {
  if (neighbor === null) {
    return <span />;
  }
  return (
    <Link to={issuePath(issueNumber, `commits/${neighbor.sha}`)}>
      <span className={styles.neighborLabel}>{label}</span>
      <span className="data">{subjectOfCommit(neighbor)}</span>
    </Link>
  );
}
