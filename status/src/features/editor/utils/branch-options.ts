import { getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github";

interface BranchOption {
  branch: string;
  label: string;
}

export function makeBranchOptions(issues: Issue[], currentNumber: number | null): BranchOption[] {
  const openIssues = issues.filter((issue) => issue.state === "open");
  const openNumbers = openIssues.map((issue) => issue.number);
  const options = openNumbers.map((issueNumber) =>
    makeOption(issues, issueNumber, `이슈 #${issueNumber} 작업 중인 코드`),
  );
  if (currentNumber === null || openNumbers.includes(currentNumber)) {
    return options;
  }
  return [makeOption(issues, currentNumber, `이슈 #${currentNumber} 의 코드`), ...options];
}

function makeOption(issues: Issue[], issueNumber: number, name: string): BranchOption {
  const issue = issues.find((item) => item.number === issueNumber);
  return {
    branch: getIssueBranch(issueNumber),
    label: issue === undefined ? name : `${name} — ${issue.title}`,
  };
}
