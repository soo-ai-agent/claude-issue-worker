import type { JSX } from "react";

import { CheckRow } from "@/features/settings/components/check-row";
import { type WorkflowCheck, WorkflowState } from "@/features/settings/utils/install-workflows";
import { StatusTone } from "@/types/status-tone";

const STATE_LABELS: Readonly<Record<WorkflowState, string>> = {
  [WorkflowState.ON]: "있음",
  [WorkflowState.OFF]: "꺼짐",
  [WorkflowState.MISSING]: "없음",
};

function toneOf(check: WorkflowCheck): StatusTone {
  switch (check.state) {
    case WorkflowState.ON:
      return StatusTone.OK;
    case WorkflowState.OFF:
      return StatusTone.WAITING;
    case WorkflowState.MISSING:
      return check.workflow.isRequired ? StatusTone.FAILED : StatusTone.IDLE;
  }
}

/** 설치 점검에서 엔진 워크플로 하나를 보여 주는 줄입니다. */
export function WorkflowRow({ check }: { check: WorkflowCheck }): JSX.Element {
  return (
    <CheckRow
      name={check.workflow.role}
      path={`.github/workflows/${check.workflow.file}`}
      detail={check.workflow.detail}
      isOptional={!check.workflow.isRequired}
      tone={toneOf(check)}
      label={STATE_LABELS[check.state]}
    />
  );
}
