export const REPOSITORY = import.meta.env.VITE_GITHUB_REPOSITORY;

// 엔진 저장소의 주소. 작업 저장소에 넣을 파일과 문서가 여기에 있다
export const ENGINE_REPOSITORY_URL = "https://github.com/soo-ai-agent/claude-issue-worker";

// 작업 공간 이름으로 등록할 수 없는 _ 를 넣어, 사람이 만든 작업 공간과 겹치지 않게 한다
export const ISSUE_DRAFT_WORKSPACE = "_issue-draft";

// 일꾼이 이슈 하나를 고치는 브랜치. 예: claude/issue-31
const ISSUE_BRANCH = /^claude\/issue-([1-9]\d{0,8})$/;

export function getIssueBranch(issueNumber: number): string {
  return `claude/issue-${issueNumber}`;
}

export function findIssueNumber(branch: string): number | null {
  const match = ISSUE_BRANCH.exec(branch);
  return match === null ? null : Number(match[1]);
}

export function getRunUrl(runId: number): string {
  return `https://github.com/${REPOSITORY}/actions/runs/${runId}`;
}
