import { branchOfIssue } from "@/config/dashboard";
import type { Issue } from "@/types/github/issue";

/** 「어느 코드를 볼까요?」에서 고를 이슈의 작업 코드 하나입니다. */
export interface BranchOption {
  readonly branch: string;
  readonly label: string;
}

/**
 * 고를 수 있는 이슈의 작업 코드입니다. 열린 이슈마다 하나예요.
 *
 * @param issues - 보드의 이슈.
 * @param current - 지금 보는 이슈의 번호. 닫힌 이슈처럼 열린 목록에 없으면 맨 앞에 넣어요. 이슈가 아니면 null.
 */
export function branchOptionsOf(issues: readonly Issue[], current: number | null): BranchOption[] {
  const openNumbers: number[] = issues.filter((issue: Issue): boolean => issue.state === "open").map((issue: Issue): number => issue.number);
  const titleOf: Map<number, string> = new Map(issues.map((issue: Issue): [number, string] => [issue.number, issue.title]));
  const numbers: number[] = current === null || openNumbers.includes(current) ? openNumbers : [current, ...openNumbers];
  return numbers.map((issueNumber: number): BranchOption => {
    const name: string = openNumbers.includes(issueNumber) ? `이슈 #${issueNumber} 작업 중인 코드` : `이슈 #${issueNumber} 의 코드`;
    const title: string | undefined = titleOf.get(issueNumber);
    return { branch: branchOfIssue(issueNumber), label: title === undefined ? name : `${name} — ${title}` };
  });
}
