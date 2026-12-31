import { getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github/issue";

export interface BranchOption {
  branch: string;
  label: string;
}

export function makeBranchOptions(issues: readonly Issue[], currentNumber: number | null): BranchOption[] {
  const openIssues: Issue[] = issues.filter((issue: Issue): boolean => issue.state === "open");
  const openNumbers: number[] = openIssues.map((issue: Issue): number => issue.number);
  const options: BranchOption[] = openNumbers.map((issueNumber: number): BranchOption => makeOption(issues, issueNumber, `이슈 #${issueNumber} 작업 중인 코드`));
  if (currentNumber === null || openNumbers.includes(currentNumber)) {
    return options;
  }
  return [makeOption(issues, currentNumber, `이슈 #${currentNumber} 의 코드`), ...options];
}

function makeOption(issues: readonly Issue[], issueNumber: number, name: string): BranchOption {
  const issue: Issue | undefined = issues.find((item: Issue): boolean => item.number === issueNumber);
  return {
    branch: getIssueBranch(issueNumber),
    label: issue === undefined ? name : `${name} — ${issue.title}`,
  };
}
