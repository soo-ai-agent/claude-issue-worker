import { REPOSITORY } from "@/config/dashboard";
import { getIssuePath, getWorkspacePath } from "@/config/paths";
import { parseTarget } from "@/features/logs/utils/logs";
import type { LogRowTarget } from "@/features/logs/types";

// 예: 「claude-workspace demo」, 「claude-workspace demo/mxx23uho」
const WORKSPACE_TITLE_PATTERN = /^claude-workspace (\S+?)(?:\/(\S+))?$/;
const TARGET_KEY_PATTERN = /^(issue|pr)#\d+$/;
const WORKSPACE_KEY_START = "workspace:";

export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace = WORKSPACE_TITLE_PATTERN.exec(title.trim());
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
    const name = key.slice(WORKSPACE_KEY_START.length);
    return name === "" ? null : { kind: "workspace", name, thread: null };
  }
  return TARGET_KEY_PATTERN.test(key) ? parseTarget(key) : null;
}

export function getTargetLabel(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return target.name;
  }
  return target.kind === "issue" ? `이슈 #${target.number}` : `PR #${target.number}`;
}

export function getPullUrl(pullNumber: number): string {
  return `https://github.com/${REPOSITORY}/pull/${pullNumber}`;
}

interface TargetHref {
  isInApp: boolean;
  to: string;
}

export function getTargetHref(target: LogRowTarget): TargetHref {
  if (target.kind === "workspace") {
    const chatPath = getWorkspacePath(target.name, "chat");
    const search = target.thread === null ? "" : `?thread=${encodeURIComponent(target.thread)}`;
    return { isInApp: true, to: `${chatPath}${search}` };
  }
  if (target.kind === "issue") {
    return { isInApp: true, to: getIssuePath(target.number, "overview") };
  }
  return { isInApp: false, to: getPullUrl(target.number) };
}
