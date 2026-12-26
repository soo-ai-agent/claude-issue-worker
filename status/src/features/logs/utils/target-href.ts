import { REPOSITORY } from "@/config/dashboard";
import { getIssuePath, getWorkspacePath } from "@/config/paths";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";

export function getTargetHref(target: LogRowTarget): TargetHref {
  if (target.kind === "workspace") {
    const thread: string = target.thread === null ? "" : `?thread=${encodeURIComponent(target.thread)}`;
    return { inApp: true, to: `${getWorkspacePath(target.name, "chat")}${thread}` };
  }
  return target.kind === "issue"
    ? { inApp: true, to: getIssuePath(target.number, "overview") }
    : { inApp: false, to: `https://github.com/${REPOSITORY}/pull/${target.number}` };
}
