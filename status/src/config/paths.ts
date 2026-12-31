// 주소를 바꾸면 app/router.tsx 도 함께 고친다
import { getIssueBranch, parseIssueNumber } from "@/config/dashboard";

export const HOME_PATH = "/";
export const ISSUES_PATH = "/issues";
export const NEW_ISSUE_PATH = "/issues/new";
export const ASK_PARAM = "ask";
export const ASK_RECOMMEND = "recommend";
export const RECOMMEND_ISSUE_PATH = `${NEW_ISSUE_PATH}?${ASK_PARAM}=${ASK_RECOMMEND}`;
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
export const SETTINGS_AUTOMATION_PATH = "/settings/automation";
export const SETTINGS_SKILLS_PATH = "/settings/skills";

export function getSkillSettingsPath(part: string): string {
  return `${SETTINGS_SKILLS_PATH}?part=${part}`;
}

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

export function getIssueCodePath(issueNumberText: string | undefined, search: string): string {
  const issueNumber = parseIssueNumber(issueNumberText);
  const branch = issueNumber === null ? null : getIssueBranch(issueNumber);
  return getFilesPath(branch, search);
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

// 예: /logs?target=issue%2331. target 은 features/logs/utils/log-target.ts 의 getTargetKey 와 같아야 한다
export function getIssueLogsPath(issueNumber: number): string {
  const target = encodeURIComponent(`issue#${issueNumber}`);
  return `${LOGS_PATH}?target=${target}`;
}
