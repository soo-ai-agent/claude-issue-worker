import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseTarget } from "@/features/logs/utils/logs";

const WORKSPACE_TITLE_PATTERN: RegExp = /^claude-workspace (\S+?)(?:\/(\S+))?$/;

export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace: RegExpExecArray | null = WORKSPACE_TITLE_PATTERN.exec(title.trim());
  if (workspace !== null) {
    return { kind: "workspace", name: workspace[1], thread: workspace[2] ?? null };
  }
  return parseTarget(title);
}

export function getTargetKey(target: LogRowTarget): string {
  return target.kind === "workspace" ? `workspace:${target.name}` : `${target.kind}#${target.number}`;
}

export function getTargetLabel(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return target.name;
  }
  return target.kind === "issue" ? `이슈 #${target.number}` : `PR #${target.number}`;
}

export function parseTargetKey(key: string | null): LogRowTarget | null {
  if (key === null) {
    return null;
  }
  if (key.startsWith("workspace:")) {
    const name: string = key.slice("workspace:".length);
    return name === "" ? null : { kind: "workspace", name: name, thread: null };
  }
  return /^(issue|pr)#\d+$/.test(key) ? parseTarget(key) : null;
}
