import type { WorkflowRun } from "@/types/github/workflow-run";

/** 목록에서 고른 실행과, 그 실행에 하려는 일이에요. 창이 열린 사이 실행이 끝나도 묻는 말이 바뀌지 않게 누른 때의 일을 적어 둬요. */
export interface RunChange {
  readonly run: WorkflowRun;
  // 실행한 역할 이름. 예: "일꾼"
  readonly who: string;
  readonly kind: "rerun" | "cancel";
}
