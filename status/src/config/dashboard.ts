/** 대시보드가 읽는 저장소. 빌드할 때 "소유자/저장소" 로 정해집니다. */
export const REPOSITORY: string = import.meta.env.VITE_GITHUB_REPOSITORY;

// 이슈 초안 대화를 기록하는 작업 공간 이름. 작업 공간 이름 규칙(영문 소문자로 시작)에 맞지 않아 사람이 만든 것과 겹치지 않는다
export const ISSUE_DRAFT_WORKSPACE: string = "_issue-draft";

/**
 * 이슈의 작업 브랜치 이름을 돌려줍니다.
 *
 * @param issueNumber - 이슈 번호.
 * @returns 착수가 정하는 브랜치 이름.
 */
export function branchOfIssue(issueNumber: number): string {
  return `claude/issue-${issueNumber}`;
}

/** 일꾼 브랜치(claude/issue-N)에서 이슈 번호를 꺼냅니다. 모양이 다르거나 번호가 0 이면 null. */
export function issueNumberOfBranch(branch: string): number | null {
  const match: RegExpExecArray | null = /^claude\/issue-([1-9]\d{0,8})$/.exec(branch);
  return match === null ? null : Number(match[1]);
}

/**
 * GitHub Actions 의 실행 화면 주소입니다.
 *
 * @param runId - 실행 id.
 * @returns github.com 의 주소.
 */
export function runUrl(runId: number): string {
  return `https://github.com/${REPOSITORY}/actions/runs/${runId}`;
}
