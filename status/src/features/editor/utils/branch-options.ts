import { getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github/issue";

export interface BranchOption {
  branch: string;
  label: string;
}

export function makeBranchOptions(issues: Issue[], current: number | null): BranchOption[] {
  const openNumbers = issues.filter((issue) => issue.state === "open").map((issue) => issue.number);
  const titleByNumber = new Map(
    issues.map((issue): [number, string] => [issue.number, issue.title]),
  );
  const numbers: number[] =
    current === null || openNumbers.includes(current) ? openNumbers : [current, ...openNumbers];
  return numbers.map((issueNumber): BranchOption => {
    const name = openNumbers.includes(issueNumber)
      ? `이슈 #${issueNumber} 작업 중인 코드`
      : `이슈 #${issueNumber} 의 코드`;
    const title = titleByNumber.get(issueNumber);
    return {
      branch: getIssueBranch(issueNumber),
      label: title === undefined ? name : `${name} — ${title}`,
    };
  });
}
