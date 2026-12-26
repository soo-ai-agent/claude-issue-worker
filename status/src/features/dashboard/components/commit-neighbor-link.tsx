import type { JSX } from "react";
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import type { Commit } from "@/types/github/commit";
import styles from "@/features/dashboard/components/commit-page.module.css";

export interface CommitNeighborLinkProps {
  readonly issueNumber: number;
  readonly neighbor: Commit | null;
  readonly label: string;
}

export function CommitNeighborLink({ issueNumber, neighbor, label }: CommitNeighborLinkProps): JSX.Element {
  if (neighbor === null) {
    return <span />;
  }
  return (
    <Link to={getIssuePath(issueNumber, `commits/${neighbor.sha}`)}>
      <span className={styles.neighborLabel}>{label}</span>
      <span className="data">{getCommitSubject(neighbor)}</span>
    </Link>
  );
}
