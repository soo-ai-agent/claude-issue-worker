import { getIssueBranch } from "@/config/dashboard";
import type { Issue } from "@/types/github";

interface BranchOption {
  branch: string;
  label: string;
}

// 브랜치를 고르는 칸의 줄들. 열린 이슈를 싣고, 지금 보는 이슈가 닫혔으면 그것도 맨 앞에 싣는다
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
