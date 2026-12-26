export const REPOSITORY: string = import.meta.env.VITE_GITHUB_REPOSITORY;

// 작업 공간 이름으로 등록할 수 없는 _ 를 넣어, 사람이 만든 작업 공간과 겹치지 않게 한다
export const ISSUE_DRAFT_WORKSPACE: string = "_issue-draft";

const ISSUE_BRANCH: RegExp = /^claude\/issue-([1-9]\d{0,8})$/;

export function getIssueBranch(issueNumber: number): string {
  return `claude/issue-${issueNumber}`;
}

export function findIssueNumber(branch: string): number | null {
  const match: RegExpExecArray | null = ISSUE_BRANCH.exec(branch);
  return match === null ? null : Number(match[1]);
}

export function getRunUrl(runId: number): string {
  return `https://github.com/${REPOSITORY}/actions/runs/${runId}`;
}
