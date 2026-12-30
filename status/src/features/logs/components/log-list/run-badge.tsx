// 실행의 배지. 실행이 끝까지 돌았는지만 알린다. 로그 목록, 로그 화면, 테스트 실행 기록이 함께 쓴다
import { StatusBadge } from "@/components/ui/status-badge";
import { getRunStatus } from "@/utils/run-status";
import type { LogRunState } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

export function RunBadge({ run }: { run: LogRunState }) {
  // 테스터와 리뷰어는 통과시키지 않아도 실행은 정상으로 끝난다. 「성공」이라고 적으면 통과한 것으로 읽혀서
  // 「끝남」이라고만 적는다. 통과했는지는 옆의 「한 일」이나 「판정」 칸이 말한다
  if (run.conclusion === "success") {
    return <StatusBadge tone={StatusTone.DONE} label="끝남" />;
  }
  const status = getRunStatus(run);
  return <StatusBadge tone={status.tone} label={status.label} />;
}
