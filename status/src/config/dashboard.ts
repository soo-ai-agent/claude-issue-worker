export const REPOSITORY = import.meta.env.VITE_GITHUB_REPOSITORY;

export const ENGINE_REPOSITORY_URL = "https://github.com/soo-ai-agent/claude-issue-worker";

// 작업 공간 이름에 쓸 수 없는 _ 를 넣어, 사람이 만든 작업 공간과 겹치지 않게 한다
export const ISSUE_DRAFT_WORKSPACE = "_issue-draft";

// 엔진이 만드는 브랜치 이름과 같아야 한다. 예: claude/issue-31
const ISSUE_BRANCH_START = "claude/issue-";
const ISSUE_NUMBER = /^[1-9]\d{0,8}$/;

export function getIssueBranch(issueNumber: number): string {
  return `${ISSUE_BRANCH_START}${issueNumber}`;
}

export function findIssueNumber(branch: string): number | null {
  if (!branch.startsWith(ISSUE_BRANCH_START)) {
    return null;
  }
  return parseIssueNumber(branch.slice(ISSUE_BRANCH_START.length));
}

export function parseIssueNumber(text: string | undefined): number | null {
  if (text === undefined || !ISSUE_NUMBER.test(text)) {
    return null;
  }
  return Number(text);
}

export function getRunUrl(runId: number): string {
  return `https://github.com/${REPOSITORY}/actions/runs/${runId}`;
}
