import { Button } from "@/components/ui/button";
import type { RunChange } from "@/features/logs/types/run-change";
import { getRoleName } from "@/features/logs/utils/role-name";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { RoleKey } from "@/config/engine";
import { getRunStatus } from "@/utils/run-status";

interface LogRunButtonProps {
  run: WorkflowRun;
  role: RoleKey;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

export function LogRunButton({ run, role, isChanging, onChangeRun }: LogRunButtonProps) {
  function askRerun() {
    onChangeRun({ run, roleName: getRoleName(role), kind: "rerun" });
  }

  function askCancel() {
    onChangeRun({ run, roleName: getRoleName(role), kind: "cancel" });
  }

  return getRunStatus(run).isFinished ? (
    <Button disabled={isChanging} onClick={askRerun}>
      다시 돌리기
    </Button>
  ) : (
    <Button data-variant="danger" disabled={isChanging} onClick={askCancel}>
      취소
    </Button>
  );
}
