import type { IssueDetail } from "@/types/issue-detail";

/**
 * 이슈의 코드를 읽을 기준입니다. PR 이 있으면 PR 의 마지막 커밋, PR 전이면 작업 브랜치의 마지막 커밋,
 * 커밋이 없으면 기본 브랜치(HEAD)예요.
 */
export function codeRefOfIssue(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}
