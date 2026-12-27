// 로그의 대상. 실행이 무엇을 두고 일했는지로, 이슈, PR, 작업 공간 가운데 하나다
import { REPOSITORY } from "@/config/dashboard";
import { getIssuePath, getWorkspacePath } from "@/config/paths";
import { parseTarget } from "@/features/logs/utils/logs";
import type { LogRowTarget } from "@/features/logs/types";

// 예: 「claude-workspace demo」, 「claude-workspace demo/mxx23uho」(뒤는 대화 번호)
const WORKSPACE_TITLE_PATTERN = /^claude-workspace (\S+?)(?:\/(\S+))?$/;
const TARGET_KEY_PATTERN = /^(issue|pr)#\d+$/;
const WORKSPACE_KEY_START = "workspace:";

// GitHub 실행의 이름에서 대상을 읽는다. 예: 「claude-work code issue #9」
export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace = WORKSPACE_TITLE_PATTERN.exec(title.trim());
  if (workspace !== null) {
    return { kind: "workspace", name: workspace[1], thread: workspace[2] ?? null };
  }
  return parseTarget(title);
}

// 주소에 적는 글. 예: 「issue#9」, 「pr#10」, 「workspace:demo」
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

interface TargetHref {
  // 대시보드 안의 화면이면 true, GitHub 이면 false
  inApp: boolean;
  to: string;
}

export function getTargetHref(target: LogRowTarget): TargetHref {
  if (target.kind === "workspace") {
    const chatPath = getWorkspacePath(target.name, "chat");
    const search = target.thread === null ? "" : `?thread=${encodeURIComponent(target.thread)}`;
    return { inApp: true, to: `${chatPath}${search}` };
  }
  if (target.kind === "issue") {
    return { inApp: true, to: getIssuePath(target.number, "overview") };
  }
  return { inApp: false, to: `https://github.com/${REPOSITORY}/pull/${target.number}` };
}
