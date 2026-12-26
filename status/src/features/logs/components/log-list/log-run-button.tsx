import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import type { RunChange } from "@/features/logs/types/run-change";
import { roleName } from "@/features/logs/utils/role-name";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { RoleKey } from "@/config/engine";
import { statusOfRun } from "@/utils/run-status";

interface LogRunButtonProps {
  readonly run: WorkflowRun;
  readonly role: RoleKey;
  // 요청을 보내는 중이면 모든 줄의 버튼을 잠가요
  readonly isChanging: boolean;
  // 누르면 확인 창을 열어요. 요청은 확인한 뒤에 보내요
  readonly onChangeRun: (change: RunChange) => void;
}

/** 끝난 실행은 다시 돌리고 도는 실행은 취소해요. 일꾼·테스터·리뷰어 실행의 마지막 시도 줄에만 있어요. */
export function LogRunButton({ run, role, isChanging, onChangeRun }: LogRunButtonProps): JSX.Element {
  function askRerun(): void {
    onChangeRun({ run: run, who: roleName(role), kind: "rerun" });
  }

  function askCancel(): void {
    onChangeRun({ run: run, who: roleName(role), kind: "cancel" });
  }

  return statusOfRun(run).isFinished
    ? <Button disabled={isChanging} onClick={askRerun}>다시 돌리기</Button>
    : <Button data-variant="danger" disabled={isChanging} onClick={askCancel}>취소</Button>;
}
