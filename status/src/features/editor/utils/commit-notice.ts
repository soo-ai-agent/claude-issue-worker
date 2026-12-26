import { isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/issue-detail";

export type CommitNotice =
  | { readonly kind: "none" }
  | { readonly kind: "direct"; readonly sha: string }
  | { readonly kind: "mine"; readonly sha: string; readonly detail: IssueDetail }
  | { readonly kind: "others"; readonly sha: string; readonly detail: IssueDetail };

export function getCommitNotice(detail: IssueDetail | null, committed: string | null, codeRef: string, reviewedSha: string | null, unreviewedHead: string | null): CommitNotice {
  if (detail === null) {
    return committed !== null && committed === codeRef ? { kind: "direct", sha: committed } : { kind: "none" };
  }
  if (committed !== null && isUnchecked(committed, codeRef, reviewedSha)) {
    return { kind: "mine", sha: committed, detail: detail };
  }
  return unreviewedHead !== null && unreviewedHead === codeRef ? { kind: "others", sha: unreviewedHead, detail: detail } : { kind: "none" };
}
