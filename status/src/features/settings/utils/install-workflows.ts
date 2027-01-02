import { EngineWorkflow } from "@/config/engine";
import type { Workflow } from "@/types/github";

export interface WorkflowInfo {
  file: EngineWorkflow;
  role: string;
  detail: string;
  isRequired: boolean;
}

export enum WorkflowState {
  ON = "on",
  OFF = "off",
  MISSING = "missing",
}

export interface WorkflowCheck {
  workflow: WorkflowInfo;
  state: WorkflowState;
}

const WORKFLOW_INFOS: WorkflowInfo[] = [
  {
    file: EngineWorkflow.DISPATCH,
    role: "착수·정리·지켜보기",
    detail: "새 이슈를 집어 일을 나눠 주고, PR 뒤 CI 를 지켜봐요.",
    isRequired: true,
  },
  {
    file: EngineWorkflow.WORK,
    role: "일꾼",
    detail: "이슈를 받아 코드를 고치고 PR 을 열어요.",
    isRequired: true,
  },
  {
    file: EngineWorkflow.REVIEW,
    role: "리뷰어",
    detail: "PR 을 읽고 고칠 점을 짚어요.",
    isRequired: true,
  },
  {
    file: EngineWorkflow.TEST,
    role: "테스터",
    detail: "고친 코드에 테스트를 더하고 돌려 봐요.",
    isRequired: false,
  },
  {
    file: EngineWorkflow.WORKSPACE,
    role: "새 이슈 대화",
    detail: "「새 이슈」 화면에서 사람과 대화하며 이슈 초안을 써요.",
    isRequired: false,
  },
  {
    file: EngineWorkflow.EVAL,
    role: "스킬 채점(Eval)",
    detail: "스킬을 바꾼 PR 의 점수를 매겨요.",
    isRequired: false,
  },
];

export function makeWorkflowChecks(workflows: readonly Workflow[]): WorkflowCheck[] {
  return WORKFLOW_INFOS.map(
    (workflow: WorkflowInfo): WorkflowCheck => ({
      workflow,
      state: getWorkflowState(workflows, workflow.file),
    }),
  );
}

export function getWorkflowState(workflows: readonly Workflow[], file: EngineWorkflow): WorkflowState {
  const found: Workflow | undefined = workflows.find((workflow: Workflow): boolean => workflow.path.endsWith(`/${file}`));
  if (found === undefined) {
    return WorkflowState.MISSING;
  }
  return found.state === "active" ? WorkflowState.ON : WorkflowState.OFF;
}

export function countUnready(checks: readonly WorkflowCheck[]): number {
  const unready: WorkflowCheck[] = checks.filter((check: WorkflowCheck): boolean => check.workflow.isRequired && check.state !== WorkflowState.ON);
  return unready.length;
}
