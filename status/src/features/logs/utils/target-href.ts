import { REPOSITORY } from "@/config/dashboard";
import { issuePath, workspacePath } from "@/config/paths";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";

/** 대상 화면 주소예요. 이슈와 대화는 대시보드 안, PR 은 GitHub 이에요. */
export function targetHrefOf(target: LogRowTarget): TargetHref {
  if (target.kind === "workspace") {
    const thread: string = target.thread === null ? "" : `?thread=${encodeURIComponent(target.thread)}`;
    return { inApp: true, to: `${workspacePath(target.name, "chat")}${thread}` };
  }
  return target.kind === "issue"
    ? { inApp: true, to: issuePath(target.number, "overview") }
    : { inApp: false, to: `https://github.com/${REPOSITORY}/pull/${target.number}` };
}
