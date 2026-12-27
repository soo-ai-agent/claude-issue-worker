import { WORKSPACE_LOG_BRANCH } from "@/lib/github/workspace";
import { WAIT_AFTER_FINISH_MS, STUCK_TURN_MS } from "@/config/refresh-interval";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";
import type { Workspace } from "@/types/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";

// 실행 이름과 기록 폴더 경로에 그대로 들어가므로 다른 글자를 받지 않는다
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function findWorkspaceProblem(
  workspace: Workspace,
  defaultBranch: string,
  baseBranch: string,
): string | null {
  if (!NAME_PATTERN.test(workspace.name)) {
    return "이름은 영문 소문자, 숫자, - 로 40자 안에서 지어 주세요.";
  }
  if (workspace.branch.trim() === "") {
    return "브랜치를 적어 주세요.";
  }
  if (workspace.branch === defaultBranch) {
    return `기본 브랜치(${defaultBranch})에는 Claude 가 바로 커밋하지 않아요. 다른 브랜치를 적어 주세요.`;
  }
  if (workspace.branch === baseBranch) {
    return `기준 브랜치(${baseBranch})에는 Claude 가 바로 커밋하지 않아요. 다른 브랜치를 적어 주세요.`;
  }
  if (workspace.branch === WORKSPACE_LOG_BRANCH) {
    return `${WORKSPACE_LOG_BRANCH} 는 대화 기록 브랜치라 쓸 수 없어요. 다른 브랜치를 적어 주세요.`;
  }
  return null;
}

export function findBusyRun(runs: WorkflowRun[], workspaceName: string): WorkflowRun | null {
  return (
    runs.find(
      (run) =>
        run.status !== "completed" &&
        run.display_title.startsWith(`claude-workspace ${workspaceName}/`),
    ) ?? null
  );
}

// 실행 목록은 최근 30개뿐이라 목록에 없는 실행은 지난 시간으로 판단한다
export function isStoppedTurn(turn: Turn, runs: WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const run = runs.find((found) => found.id === turn.run);
  if (run === undefined) {
    return now - Date.parse(turn.at) > STUCK_TURN_MS;
  }
  return run.status === "completed" && now - Date.parse(run.updated_at) > WAIT_AFTER_FINISH_MS;
}

export function hasRunningThread(threads: Thread[], runs: WorkflowRun[], now: number): boolean {
  return threads.some((thread) => {
    const last = thread.turns.at(-1);
    return (
      last !== undefined && last.state === TurnState.RUNNING && !isStoppedTurn(last, runs, now)
    );
  });
}

function hasTurnOfRun(turns: Turn[], run: WorkflowRun): boolean {
  return turns.some((turn) => turn.run === run.id);
}

export function getLostRuns(
  runs: WorkflowRun[],
  workspaceName: string,
  threadId: string,
  turns: Turn[],
): WorkflowRun[] {
  const threadRuns = runs.filter(
    (run) => run.display_title === `claude-workspace ${workspaceName}/${threadId}`,
  );
  return threadRuns.filter((run) => run.status === "completed" && !hasTurnOfRun(turns, run));
}

export function isStartingInThread(
  busyRun: WorkflowRun | null,
  threadId: string,
  turns: Turn[],
): boolean {
  return (
    busyRun !== null &&
    busyRun.display_title.endsWith(`/${threadId}`) &&
    !hasTurnOfRun(turns, busyRun)
  );
}

export function makeThreadId(now: number): string {
  return now.toString(36);
}

// 꼬리표 줄이 글과 붙어 있으면 마크다운이 그 안의 제목과 목록을 그리지 않는다
const DRAFT_TAG_PATTERN = /^[ \t]*<(\/?)(issue|current-issue)>[ \t]*$/gm;
const DRAFT_LABELS: Record<string, string> = {
  issue: "이슈 초안",
  "current-issue": "지금 이슈 내용",
};

export function makeTurnMarkdown(text: string): string {
  return text.replace(DRAFT_TAG_PATTERN, (_whole, closing, tag) =>
    closing === "/" ? "\n\n---\n\n" : `\n\n---\n\n**${DRAFT_LABELS[tag]}**\n\n`,
  );
}
