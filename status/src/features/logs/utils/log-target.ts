import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseTarget } from "@/features/logs/utils/logs";

const WORKSPACE_TITLE_PATTERN: RegExp = /^claude-workspace (\S+?)(?:\/(\S+))?$/;

/** 실행 이름에서 대상을 읽어요. "… issue #9", "… PR #10", "claude-workspace demo/mxx23uho". */
export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace: RegExpExecArray | null = WORKSPACE_TITLE_PATTERN.exec(title.trim());
  if (workspace !== null) {
    return { kind: "workspace", name: workspace[1], thread: workspace[2] ?? null };
  }
  return parseTarget(title);
}

/** 주소의 ?target= 값이에요. "issue#9", "pr#10", "workspace:demo". */
export function targetKeyOf(target: LogRowTarget): string {
  return target.kind === "workspace" ? `workspace:${target.name}` : `${target.kind}#${target.number}`;
}

export function targetLabelOf(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return target.name;
  }
  return target.kind === "issue" ? `이슈 #${target.number}` : `PR #${target.number}`;
}

/** ?target= 값을 다시 대상으로 읽어요. 모르는 꼴이면 null 이에요. */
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
