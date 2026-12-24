/** 대시보드가 읽는 저장소. 빌드할 때 "소유자/저장소" 로 정해집니다. */
export const REPOSITORY: string = import.meta.env.VITE_GITHUB_REPOSITORY;

export const RELOAD_INTERVAL_MS: number = 15000;
// 역할이 도는 동안 그 활동만 읽는 간격. 바뀌지 않은 응답은 304 라 사용량이 들지 않는다
export const LIVE_INTERVAL_MS: number = 2000;
// 도는 것이 있는 목록(대화, 테스트 실행)을 읽는 간격. 목록 전체를 읽으므로 활동 하나보다 느리게 읽는다
export const RUNNING_INTERVAL_MS: number = 5000;
// 실행의 잡이 아직 생기지 않았을 때 다시 물어보는 간격
export const JOB_WAIT_INTERVAL_MS: number = 10000;
// 한 번 읽은 것을 다시 읽지 않고 쓰는 시간. 읽는 것마다 따로 적어, 하나를 바꿔도 다른 것이 함께 바뀌지 않는다
export const STALE_MS = {
  // 로그 목록과 그 워크플로의 실행은 같은 주기로 읽는다
  logs: 60_000,
  skillVersions: 60_000,
  importGraph: 60_000,
  latestTestedPr: 60_000,
  repoCandidates: 5 * 60_000,
  repoSurvey: 5 * 60_000,
  testCatalog: 5 * 60_000,
} as const;

export const HOME_PATH: string = "/";
export const ISSUES_PATH: string = "/issues";
export const NEW_ISSUE_PATH: string = "/issues/new";
export const DRAFTS_PATH: string = "/issues/drafts";
export const ISSUES_FLOW_PATH: string = "/issues/flow";
export const ISSUES_PERSON_PATH: string = "/issues/person";
// 이슈 초안 대화를 기록하는 작업 공간 이름. 작업 공간 이름 규칙(영문 소문자로 시작)에 맞지 않아 사람이 만든 것과 겹치지 않는다
export const ISSUE_DRAFT_WORKSPACE: string = "_issue-draft";
export const TOKEN_PATH: string = "/token";
export const FILES_PATH: string = "/files";
export const WORKSPACE_PATH: string = "/workspace";
export const SETTINGS_PATH: string = "/settings";
export const EVAL_PATH: string = "/eval";
export const TESTS_PATH: string = "/tests";
export const BRAIN_PATH: string = "/brain";
export const SKILLS_PATH: string = "/skills";
export const NEW_SKILL_PATH: string = "/skills/new";
export const SKILLS_REPO_PATH: string = "/skills/repo";
export const SKILLS_LIST_PATH: string = "/skills/list";
export const LOGS_PATH: string = "/logs";
export const RUNS_PATH: string = "/runs";
export const PULLS_PATH: string = "/pulls";
export const TIMELINE_PATH: string = "/timeline";
export const AUTOMATION_PATH: string = "/automation";
export const HOW_PATH: string = "/how";
export const SETTINGS_SYSTEM_PATH: string = "/settings/system";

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
 * 「파일」 화면의 주소를 돌려줍니다. 예전 이슈 「코드」 탭의 주소(?path=..&view=..&lines=..&scope=..)도 이것으로 옮겨요.
 *
 * @param branch - 볼 브랜치. null 이면 기본 브랜치예요(주소에 적지 않아요).
 * @param params - 파일과 보는 방식(path, view, lines, scope). 주소의 ? 뒤 글자를 그대로 넘겨도 돼요.
 * @returns 라우터 경로.
 */
export function filesPath(branch: string | null, params: string | Record<string, string> = ""): string {
  const query: URLSearchParams = new URLSearchParams(branch === null ? [] : [["branch", branch]]);
  new URLSearchParams(params).forEach((value: string, name: string) => {
    if (name !== "branch") {
      query.append(name, value);
    }
  });
  const text: string = query.toString();
  return text === "" ? FILES_PATH : `${FILES_PATH}?${text}`;
}

/** 예전 이슈 「코드」 탭의 주소를 「파일」 화면의 주소로 옮깁니다. 번호가 이슈 번호 모양이 아니면 기본 코드로 가요. */
export function filesPathOfIssueCode(issueNumber: string | undefined, search: string): string {
  const branch: string = `claude/issue-${issueNumber}`;
  return filesPath(issueNumberOfBranch(branch) === null ? null : branch, search);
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

/**
 * 「단계별 흐름」에서 단계 하나를 보는 화면의 주소를 돌려줍니다.
 *
 * @param stage - 단계 이름(Stage 값). 예: "work".
 * @returns 라우터 경로.
 */
export function issuesFlowStagePath(stage: string): string {
  return `${ISSUES_FLOW_PATH}/${stage}`;
}

/**
 * 작업 공간 화면의 주소를 돌려줍니다.
 *
 * @param name - 작업 공간 이름.
 * @param tab - 세부 메뉴 이름.
 * @returns 라우터 경로.
 */
export function workspacePath(name: string, tab: string): string {
  return `${WORKSPACE_PATH}/${name}/${tab}`;
}

/**
 * 브레인 화면에서 노트 하나를 여는 주소를 돌려줍니다.
 *
 * @param path - 저장소 맨 위에서 본 노트 경로.
 * @returns 라우터 경로.
 */
export function brainNotePath(path: string): string {
  return `${BRAIN_PATH}?note=${encodeURIComponent(path)}`;
}

/**
 * 공유 스킬 화면의 주소를 돌려줍니다.
 *
 * @param group - 스킬 그룹.
 * @param name - 스킬 이름.
 * @param tab - 상세 아래 화면. 비우면 상세입니다.
 * @returns 라우터 경로.
 */
export function skillPath(group: string, name: string, tab: string = ""): string {
  const path: string = `${SKILLS_PATH}/${encodeURIComponent(group)}/${encodeURIComponent(name)}`;
  return tab === "" ? path : `${path}/${tab}`;
}

/**
 * 실행 로그 화면의 주소를 돌려줍니다.
 *
 * @param role - 역할 이름(RoleKey).
 * @param runKey - "<실행 id>-<시도 번호>".
 * @returns 라우터 경로.
 */
export function logPath(role: string, runKey: string): string {
  return `${LOGS_PATH}/${role}/${runKey}`;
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
