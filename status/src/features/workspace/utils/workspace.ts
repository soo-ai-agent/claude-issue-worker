import type { Workspace } from "@/features/workspace/types/workspace";
import type { WorkflowRun } from "@/types/github";

// 실행 이름(run-name)과 기록 폴더에 들어가므로 영문 소문자, 숫자, - 만 쓴다
const NAME_PATTERN: RegExp = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * 등록하려는 작업 공간에서 고칠 점을 돌려줍니다. 없으면 null 입니다.
 *
 * @param workspace - 등록하려는 작업 공간.
 * @param defaultBranch - 저장소 기본 브랜치. Claude 가 바로 커밋하면 안 되는 브랜치입니다.
 */
export function workspaceProblem(workspace: Workspace, defaultBranch: string): string | null {
  if (!NAME_PATTERN.test(workspace.name)) {
    return "이름은 영문 소문자, 숫자, - 로 40자 안에서 지어 주세요.";
  }
  if (workspace.branch.trim() === "") {
    return "브랜치를 적어 주세요.";
  }
  if (workspace.branch === defaultBranch) {
    return `기본 브랜치(${defaultBranch})에는 Claude 가 바로 커밋하지 않아요. 다른 브랜치를 적어 주세요.`;
  }
  return null;
}

function isRunOf(run: WorkflowRun, workspaceName: string): boolean {
  return run.display_title.startsWith(`claude-workspace ${workspaceName}/`);
}

/** 작업 공간의 실행이 도는 중이거나 줄 서 있으면 그 실행입니다. 한 브랜치에 하나만 돌므로 그동안 보내기를 막습니다. */
export function busyRun(runs: readonly WorkflowRun[], workspaceName: string): WorkflowRun | null {
  return runs.find((run: WorkflowRun) => isRunOf(run, workspaceName) && run.status !== "completed") ?? null;
}

/** 새 대화 id 입니다. 시각을 36진수로 써서 짧고 순서대로 늘어섭니다. */
export function newThreadId(now: number): string {
  return now.toString(36);
}
