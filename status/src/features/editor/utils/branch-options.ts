import { findIssueNumber, getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github";

export interface BranchOption {
  branch: string;
  label: string;
}

export function makeBranchOptions(issues: readonly Issue[], currentBranch: string): BranchOption[] {
  const openIssues: Issue[] = issues.filter((issue: Issue): boolean => issue.state === "open");
  const options: BranchOption[] = openIssues.map(
    ({ number, title }: Issue): BranchOption => ({
      branch: getIssueBranch(number),
      label: `이슈 #${number} 작업 중인 코드 — ${title}`,
    }),
  );
  const currentNumber: number | null = findIssueNumber(currentBranch);
  if (currentNumber === null || options.some((option: BranchOption): boolean => option.branch === currentBranch)) {
    return options;
  }
  const currentIssue: Issue | undefined = issues.find((issue: Issue): boolean => issue.number === currentNumber);
  const name: string = `이슈 #${currentNumber} 의 코드`;
  return [{ branch: currentBranch, label: currentIssue === undefined ? name : `${name} — ${currentIssue.title}` }, ...options];
}
