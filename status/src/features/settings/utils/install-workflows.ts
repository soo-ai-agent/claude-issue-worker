import type { Workflow } from "@/types/github/workflow";

/** 엔진이 쓰는 워크플로 하나와, 무슨 일을 하는지입니다. */
export interface EngineWorkflow {
  readonly file: string;
  readonly role: string;
  readonly detail: string;
  // 없으면 엔진이 못 도는지
  readonly isRequired: boolean;
}

export enum WorkflowState {
  ON = "on",
  // 있지만 꺼졌다
  OFF = "off",
  MISSING = "missing",
}

/** 엔진이 쓰는 워크플로와, 작업 저장소에서 찾은 상태입니다. */
export interface WorkflowCheck {
  readonly workflow: EngineWorkflow;
  readonly state: WorkflowState;
}

const ENGINE_WORKFLOWS: readonly EngineWorkflow[] = [
  { file: "claude-dispatch.yml", role: "착수·정리·지켜보기", detail: "새 이슈를 집어 일을 나눠 주고, PR 뒤 CI 를 지켜봐요.", isRequired: true },
  { file: "claude-work.yml", role: "일꾼", detail: "이슈를 받아 코드를 고치고 PR 을 열어요.", isRequired: true },
  { file: "claude-review.yml", role: "리뷰어", detail: "PR 을 읽고 고칠 점을 짚어요.", isRequired: true },
  { file: "claude-test.yml", role: "테스터", detail: "고친 코드에 테스트를 더하고 돌려 봐요.", isRequired: false },
  { file: "claude-workspace.yml", role: "대화로 작업", detail: "「대화로 작업」 화면에서 사람과 대화하며 일해요.", isRequired: false },
  { file: "claude-eval.yml", role: "스킬 채점", detail: "스킬을 바꾼 PR 의 점수를 매겨요.", isRequired: false },
];

function stateOf(workflows: readonly Workflow[], file: string): WorkflowState {
  const found: Workflow | null = workflows.find((workflow: Workflow): boolean => workflow.path.endsWith(`/${file}`)) ?? null;
  if (found === null) {
    return WorkflowState.MISSING;
  }
  return found.state === "active" ? WorkflowState.ON : WorkflowState.OFF;
}

/** 엔진이 쓰는 워크플로마다 작업 저장소에 있고 켜져 있는지 봅니다. */
export function workflowChecksOf(workflows: readonly Workflow[]): WorkflowCheck[] {
  return ENGINE_WORKFLOWS.map((workflow: EngineWorkflow): WorkflowCheck => ({ workflow: workflow, state: stateOf(workflows, workflow.file) }));
}

/** 꼭 있어야 하는 워크플로 가운데 없거나 꺼진 수입니다. */
export function countUnready(checks: readonly WorkflowCheck[]): number {
  return checks.filter((check: WorkflowCheck): boolean => check.workflow.isRequired && check.state !== WorkflowState.ON).length;
}
