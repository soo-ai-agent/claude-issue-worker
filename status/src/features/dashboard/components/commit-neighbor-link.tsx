import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import styles from "@/features/dashboard/components/commit-page.module.css";
import type { Commit } from "@/types/github";

export interface CommitNeighborLinkProps {
  issueNumber: number;
  neighbor: Commit | null;
  label: string;
}

export function CommitNeighborLink({ issueNumber, neighbor, label }: CommitNeighborLinkProps) {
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
