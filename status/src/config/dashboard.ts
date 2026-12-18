/** 대시보드가 읽는 저장소. 빌드할 때 "소유자/저장소" 로 정해집니다. */
export const REPOSITORY: string = import.meta.env.VITE_GITHUB_REPOSITORY;

export const RELOAD_INTERVAL_MS: number = 15000;

export const HOME_PATH: string = "/";
export const ISSUES_PATH: string = "/issues";
export const NEW_ISSUE_PATH: string = "/issues/new";
export const TOKEN_PATH: string = "/token";

/**
 * 이슈의 작업 브랜치 이름을 돌려줍니다.
 *
 * @param issueNumber - 이슈 번호.
 * @returns 착수가 정하는 브랜치 이름.
 */
export function branchOfIssue(issueNumber: number): string {
  return `claude/issue-${issueNumber}`;
}

/**
 * 이슈 화면의 주소를 돌려줍니다.
 *
 * @param issueNumber - 이슈 번호.
 * @param tab - 세부 메뉴 이름.
 * @returns 라우터 경로.
 */
export function issuePath(issueNumber: number, tab: string): string {
  return `${ISSUES_PATH}/${issueNumber}/${tab}`;
}
