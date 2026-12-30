import type { Workflow } from "@/types/github";

interface EngineWorkflow {
  file: string;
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
  workflow: EngineWorkflow;
  state: WorkflowState;
}

// 엔진이 쓰는 워크플로 파일. 작업 저장소의 .github/workflows 에 있어야 한다
const ENGINE_WORKFLOWS: EngineWorkflow[] = [
  {
    file: "claude-dispatch.yml",
    role: "착수·정리·지켜보기",
    detail: "새 이슈를 집어 일을 나눠 주고, PR 뒤 CI 를 지켜봐요.",
    isRequired: true,
  },
  {
    file: "claude-work.yml",
    role: "일꾼",
    detail: "이슈를 받아 코드를 고치고 PR 을 열어요.",
    isRequired: true,
  },
  {
    file: "claude-review.yml",
    role: "리뷰어",
    detail: "PR 을 읽고 고칠 점을 짚어요.",
    isRequired: true,
  },
  {
    file: "claude-test.yml",
    role: "테스터",
    detail: "고친 코드에 테스트를 더하고 돌려 봐요.",
    isRequired: false,
  },
  {
    file: "claude-workspace.yml",
    role: "대화로 작업",
    detail:
      "「대화로 작업」 화면에서 사람과 대화하며 일해요. 「새 이슈」 화면의 초안 대화도 이 파일을 써요.",
    isRequired: false,
  },
  {
    file: "claude-eval.yml",
    role: "스킬 채점(Eval)",
    detail: "스킬을 바꾼 PR 의 점수를 매겨요.",
    isRequired: false,
  },
];

export function makeWorkflowChecks(workflows: Workflow[]): WorkflowCheck[] {
  return ENGINE_WORKFLOWS.map((workflow) => ({
    workflow,
    state: getWorkflowState(workflows, workflow.file),
  }));
}

function getWorkflowState(workflows: Workflow[], file: string): WorkflowState {
  const found = workflows.find((workflow) => workflow.path.endsWith(`/${file}`));
  if (found === undefined) {
    return WorkflowState.MISSING;
  }
  return found.state === "active" ? WorkflowState.ON : WorkflowState.OFF;
}

// 꼭 필요한데 켜져 있지 않은 워크플로의 수
export function countUnready(checks: WorkflowCheck[]): number {
  const unready = checks.filter(
    (check) => check.workflow.isRequired && check.state !== WorkflowState.ON,
  );
  return unready.length;
}
