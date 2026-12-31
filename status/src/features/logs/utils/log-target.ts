import { ISSUE_DRAFT_WORKSPACE, REPOSITORY } from "@/config/dashboard";
import { DRAFTS_PATH, getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { parseTarget } from "@/features/logs/utils/logs";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { WORKSPACE_LOG_BRANCH } from "@/lib/github/workspace";

// 예: 「claude-workspace demo」, 「claude-workspace demo/mxx23uho」
const WORKSPACE_TITLE_PATTERN: RegExp = /^claude-workspace (\S+?)(?:\/(\S+))?$/;
const TARGET_KEY_PATTERN: RegExp = /^(issue|pr)#\d+$/;
const WORKSPACE_KEY_START: string = "workspace:";

export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace: RegExpExecArray | null = WORKSPACE_TITLE_PATTERN.exec(title.trim());
  if (workspace !== null) {
    return { kind: "workspace", name: workspace[1], thread: workspace[2] ?? null };
  }
  return parseTarget(title);
}

export function getTargetKey(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return `${WORKSPACE_KEY_START}${target.name}`;
  }
  return `${target.kind}#${target.number}`;
}

export function parseTargetKey(key: string | null): LogRowTarget | null {
  if (key === null) {
    return null;
  }
  if (key.startsWith(WORKSPACE_KEY_START)) {
    const name: string = key.slice(WORKSPACE_KEY_START.length);
    return name === "" ? null : { kind: "workspace", name, thread: null };
  }
  return TARGET_KEY_PATTERN.test(key) ? parseTarget(key) : null;
}

export function getTargetLabel(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return target.name === ISSUE_DRAFT_WORKSPACE ? "새 이슈 대화" : target.name;
  }
  return target.kind === "issue" ? `이슈 #${target.number}` : `PR #${target.number}`;
}

export function getPullUrl(pullNumber: number): string {
  return `https://github.com/${REPOSITORY}/pull/${pullNumber}`;
}

export interface TargetHref {
  isInApp: boolean;
  to: string;
}

function getThreadHref(name: string, thread: string | null): TargetHref {
  if (name !== ISSUE_DRAFT_WORKSPACE) {
    const folderUrl: string = `https://github.com/${REPOSITORY}/tree/${WORKSPACE_LOG_BRANCH}/threads/${name}`;
    return { isInApp: false, to: folderUrl };
  }
  if (thread === null) {
    return { isInApp: true, to: DRAFTS_PATH };
  }
  return { isInApp: true, to: `${NEW_ISSUE_PATH}?thread=${encodeURIComponent(thread)}` };
}

export function getTargetHref(target: LogRowTarget): TargetHref {
  if (target.kind === "workspace") {
    return getThreadHref(target.name, target.thread);
  }
  if (target.kind === "issue") {
    return { isInApp: true, to: getIssuePath(target.number, "overview") };
  }
  return { isInApp: false, to: getPullUrl(target.number) };
}
