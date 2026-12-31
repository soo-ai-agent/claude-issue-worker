import type { JSX } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunStatus, type RunStatus } from "@/utils/run-status";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import { StatusTone } from "@/types/status-tone";

export function RunBadge({ run }: { run: LogRunState }): JSX.Element {
  // 테스터와 리뷰어는 통과시키지 않아도 실행은 success 로 끝나서 「성공」이라고 적지 않는다
  if (run.conclusion === "success") {
    return <StatusBadge tone={StatusTone.DONE} label="끝남" />;
  }
  const status: RunStatus = getRunStatus(run);
  return <StatusBadge tone={status.tone} label={status.label} />;
}
