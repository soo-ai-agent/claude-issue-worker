// 대시보드의 화면 주소. 주소를 바꾸면 app/router.tsx 도 함께 고친다
import { findIssueNumber } from "@/config/dashboard";

export const HOME_PATH = "/";
export const ISSUES_PATH = "/issues";
export const NEW_ISSUE_PATH = "/issues/new";
// 추천을 부탁하는 말을 입력 칸에 넣은 채로 여는 「새 이슈」 주소.
// ask=recommend 는 받는 쪽(pages/issues/new.tsx)이 읽는 이름과 같아야 한다
export const RECOMMEND_ISSUE_PATH = `${NEW_ISSUE_PATH}?ask=recommend`;
export const DRAFTS_PATH = "/issues/drafts";
export const ISSUES_FLOW_PATH = "/issues/flow";
export const ISSUES_PERSON_PATH = "/issues/person";
export const TOKEN_PATH = "/token";
export const FILES_PATH = "/files";
export const WORKSPACE_PATH = "/workspace";
export const SETTINGS_PATH = "/settings";
export const EVAL_PATH = "/eval";
export const TESTS_PATH = "/tests";
export const BRAIN_PATH = "/brain";
export const SKILLS_PATH = "/skills";
export const NEW_SKILL_PATH = "/skills/new";
export const SKILLS_REPO_PATH = "/skills/repo";
export const SKILLS_LIST_PATH = "/skills/list";
export const LOGS_PATH = "/logs";
export const TIMELINE_PATH = "/timeline";
export const AUTOMATION_PATH = "/automation";
export const HOW_PATH = "/how";
export const SETTINGS_SYSTEM_PATH = "/settings/system";
// 「설정 › 이슈 자동화」 화면. 그 안의 탭은 ?part= 로 고른다. 예: /settings/automation?part=merge
export const SETTINGS_AUTOMATION_PATH = "/settings/automation";
// 그 화면의 탭 이름. 모르는 이름은 말없이 「흐름」 탭이 되므로 글자로 적지 않고 이 타입으로 받는다
export type AutomationPart = "rework" | "ci" | "merge" | "eval";

export function getAutomationSettingsPath(part: AutomationPart): string {
  return `${SETTINGS_AUTOMATION_PATH}?part=${part}`;
}

export function getFilesPath(
  branch: string | null,
  params: string | Record<string, string> = "",
): string {
  const query = new URLSearchParams();
  if (branch !== null) {
    query.append("branch", branch);
  }
  new URLSearchParams(params).forEach((value, name) => {
    if (name !== "branch") {
      query.append(name, value);
    }
  });
  const text = query.toString();
  return text === "" ? FILES_PATH : `${FILES_PATH}?${text}`;
}

export function getIssueCodePath(issueNumber: string | undefined, search: string): string {
  const branch = `claude/issue-${issueNumber}`;
  const isIssueBranch = findIssueNumber(branch) !== null;
  return getFilesPath(isIssueBranch ? branch : null, search);
}

export function getIssuePath(issueNumber: number, tab: string): string {
  return `${ISSUES_PATH}/${issueNumber}/${tab}`;
}

export function getFlowStagePath(stage: string): string {
  return `${ISSUES_FLOW_PATH}/${stage}`;
}

export function getWorkspacePath(name: string, tab: string): string {
  return `${WORKSPACE_PATH}/${name}/${tab}`;
}

export function getBrainNotePath(path: string): string {
  return `${BRAIN_PATH}?note=${encodeURIComponent(path)}`;
}

export function getSkillPath(group: string, name: string, tab: string = ""): string {
  const path = `${SKILLS_PATH}/${encodeURIComponent(group)}/${encodeURIComponent(name)}`;
  return tab === "" ? path : `${path}/${tab}`;
}

export function getLogPath(role: string, runKey: string): string {
  return `${LOGS_PATH}/${role}/${runKey}`;
}

// 로그 목록을 이슈 하나로 거른 주소. 예: /logs?target=issue%2331
// target 의 모양(issue#31)은 features/logs/utils/log-target.ts 의 getTargetKey 와 같아야 한다
export function getIssueLogsPath(issueNumber: number): string {
  const target = encodeURIComponent(`issue#${issueNumber}`);
  return `${LOGS_PATH}?target=${target}`;
}
