import { getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github/issue";

export interface BranchOption {
  readonly branch: string;
  readonly label: string;
}

export function makeBranchOptions(issues: readonly Issue[], current: number | null): BranchOption[] {
  const openNumbers: number[] = issues.filter((issue: Issue): boolean => issue.state === "open").map((issue: Issue): number => issue.number);
  const titleByNumber: Map<number, string> = new Map(issues.map((issue: Issue): [number, string] => [issue.number, issue.title]));
  const numbers: number[] = current === null || openNumbers.includes(current) ? openNumbers : [current, ...openNumbers];
  return numbers.map((issueNumber: number): BranchOption => {
    const name: string = openNumbers.includes(issueNumber) ? `이슈 #${issueNumber} 작업 중인 코드` : `이슈 #${issueNumber} 의 코드`;
    const title: string | undefined = titleByNumber.get(issueNumber);
    return { branch: getIssueBranch(issueNumber), label: title === undefined ? name : `${name} — ${title}` };
  });
}
