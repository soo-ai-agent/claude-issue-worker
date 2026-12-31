// 주소를 바꾸면 app/router.tsx 도 함께 고친다
import { getIssueBranch, parseIssueNumber } from "@/config/dashboard";

export const HOME_PATH: string = "/";
export const ISSUES_PATH: string = "/issues";
export const NEW_ISSUE_PATH: string = "/issues/new";
export const ASK_PARAM: string = "ask";
export const ASK_RECOMMEND: string = "recommend";
export const RECOMMEND_ISSUE_PATH: string = `${NEW_ISSUE_PATH}?${ASK_PARAM}=${ASK_RECOMMEND}`;
export const DRAFTS_PATH: string = "/issues/drafts";
export const ISSUES_FLOW_PATH: string = "/issues/flow";
export const ISSUES_PERSON_PATH: string = "/issues/person";
export const TOKEN_PATH: string = "/token";
export const FILES_PATH: string = "/files";
export const SETTINGS_PATH: string = "/settings";
export const EVAL_PATH: string = "/eval";
export const TESTS_PATH: string = "/tests";
export const BRAIN_PATH: string = "/brain";
export const SKILLS_PATH: string = "/skills";
export const NEW_SKILL_PATH: string = "/skills/new";
export const SKILLS_REPO_PATH: string = "/skills/repo";
export const SKILLS_LIST_PATH: string = "/skills/list";
export const LOGS_PATH: string = "/logs";
export const TIMELINE_PATH: string = "/timeline";
export const AUTOMATION_PATH: string = "/automation";
export const HOW_PATH: string = "/how";
export const SETTINGS_SYSTEM_PATH: string = "/settings/system";
export const SETTINGS_AUTOMATION_PATH: string = "/settings/automation";
export const SETTINGS_SKILLS_PATH: string = "/settings/skills";

export function getSkillSettingsPath(part: string): string {
  return `${SETTINGS_SKILLS_PATH}?part=${part}`;
}

export type AutomationPart = "rework" | "ci" | "merge" | "eval";

export function getAutomationSettingsPath(part: AutomationPart): string {
  return `${SETTINGS_AUTOMATION_PATH}?part=${part}`;
}

export function getFilesPath(branch: string | null, params: string | Record<string, string> = ""): string {
  const query: URLSearchParams = new URLSearchParams();
  if (branch !== null) {
    query.append("branch", branch);
  }
  new URLSearchParams(params).forEach((value: string, name: string): void => {
    if (name !== "branch") {
      query.append(name, value);
    }
  });
  const text: string = query.toString();
  return text === "" ? FILES_PATH : `${FILES_PATH}?${text}`;
}

export function getIssueCodePath(issueNumberText: string | undefined, search: string): string {
  const issueNumber: number | null = parseIssueNumber(issueNumberText);
  const branch: string | null = issueNumber === null ? null : getIssueBranch(issueNumber);
  return getFilesPath(branch, search);
}

export function getIssuePath(issueNumber: number, tab: string): string {
  return `${ISSUES_PATH}/${issueNumber}/${tab}`;
}

export function getFlowStagePath(stage: string): string {
  return `${ISSUES_FLOW_PATH}/${stage}`;
}

export function getBrainNotePath(path: string): string {
  return `${BRAIN_PATH}?note=${encodeURIComponent(path)}`;
}

export function getSkillPath(group: string, name: string, tab: string = ""): string {
  const path: string = `${SKILLS_PATH}/${encodeURIComponent(group)}/${encodeURIComponent(name)}`;
  return tab === "" ? path : `${path}/${tab}`;
}

export function getLogPath(role: string, runKey: string): string {
  return `${LOGS_PATH}/${role}/${runKey}`;
}

// 예: /logs?target=issue%2331. target 은 features/logs/utils/log-target.ts 의 getTargetKey 와 같아야 한다
export function getIssueLogsPath(issueNumber: number): string {
  const target: string = encodeURIComponent(`issue#${issueNumber}`);
  return `${LOGS_PATH}?target=${target}`;
}
