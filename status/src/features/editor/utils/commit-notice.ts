import { isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/issue-detail";

/** 검사를 거치지 않은 커밋을 알리는 안내입니다. */
export type CommitNotice =
  | { readonly kind: "none" }
  // 기본 브랜치에 바로 올린 커밋
  | { readonly kind: "direct"; readonly sha: string }
  // 이 브라우저에서 이슈의 작업 브랜치에 올린 커밋
  | { readonly kind: "mine"; readonly sha: string; readonly detail: IssueDetail }
  // 다른 브라우저나 다른 사람이 리뷰 뒤에 올린 커밋
  | { readonly kind: "others"; readonly sha: string; readonly detail: IssueDetail };

/**
 * 어떤 안내를 띄울지 정합니다.
 *
 * @param detail - 이슈. 기본 브랜치를 보고 있으면 null.
 * @param committed - 이 브라우저에서 마지막으로 올린 커밋.
 * @param codeRef - 화면이 보여 주는 커밋.
 * @param reviewedSha - 리뷰어가 마지막으로 본 커밋.
 * @param unreviewedHead - 「통과」로 보이는 PR 에 리뷰 뒤 올라온 커밋.
 */
export function commitNoticeOf(detail: IssueDetail | null, committed: string | null, codeRef: string, reviewedSha: string | null, unreviewedHead: string | null): CommitNotice {
  if (detail === null) {
    return committed !== null && committed === codeRef ? { kind: "direct", sha: committed } : { kind: "none" };
  }
  if (committed !== null && isUnchecked(committed, codeRef, reviewedSha)) {
    return { kind: "mine", sha: committed, detail: detail };
  }
  return unreviewedHead !== null && unreviewedHead === codeRef ? { kind: "others", sha: unreviewedHead, detail: detail } : { kind: "none" };
}
