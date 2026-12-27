import { isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/issue-detail";

export type CommitNotice =
  | { kind: "none" }
  | { kind: "direct"; sha: string }
  | { kind: "mine"; sha: string; detail: IssueDetail }
  | { kind: "others"; sha: string; detail: IssueDetail };

export function getCommitNotice(
  detail: IssueDetail | null,
  committed: string | null,
  codeRef: string,
  reviewedSha: string | null,
  unreviewedSha: string | null,
): CommitNotice {
  if (detail === null) {
    return committed === codeRef ? { kind: "direct", sha: committed } : { kind: "none" };
  }
  if (committed !== null && isUnchecked(committed, codeRef, reviewedSha)) {
    return { kind: "mine", sha: committed, detail };
  }
  if (unreviewedSha === codeRef) {
    return { kind: "others", sha: unreviewedSha, detail };
  }
  return { kind: "none" };
}
