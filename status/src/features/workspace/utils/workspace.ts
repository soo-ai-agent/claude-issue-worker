import { WORKSPACE_LOG_BRANCH } from "@/lib/github/workspace";
import { WAIT_AFTER_FINISH_MS, STUCK_TURN_MS } from "@/config/refresh-interval";
import { type Thread, type Turn, TurnState, type Workspace } from "@/types/shared";
import type { WorkflowRun } from "@/types/github";

// 실행 이름과 기록 폴더 경로에 그대로 들어가므로 다른 글자를 받지 않는다. 예: web, my-app-2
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

// 실행의 제목은 「claude-workspace 작업/대화번호」다. 예: claude-workspace web/mxuh1sgk
export function findBusyRun(runs: WorkflowRun[], workspaceName: string): WorkflowRun | null {
  const titleStart = `claude-workspace ${workspaceName}/`;
  const busyRun = runs.find((run) => {
    const isThisWorkspace = run.display_title.startsWith(titleStart);
    return isThisWorkspace && run.status !== "completed";
  });
  return busyRun ?? null;
}

// 실행 목록은 최근 30개뿐이라 목록에 없는 실행은 지난 시간으로 판단한다
export function isStoppedTurn(turn: Turn, runs: WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const run = runs.find((item) => item.id === turn.run);
  if (run === undefined) {
    return now - Date.parse(turn.at) > STUCK_TURN_MS;
  }
  if (run.status !== "completed") {
    return false;
  }
  // 방금 끝난 실행은 답을 아직 받지 못했을 수 있어 조금 기다린다
  return now - Date.parse(run.updated_at) > WAIT_AFTER_FINISH_MS;
}

export function hasRunningThread(threads: Thread[], runs: WorkflowRun[], now: number): boolean {
  return threads.some((thread) => {
    const lastTurn = thread.turns.at(-1);
    if (lastTurn?.state !== TurnState.RUNNING) {
      return false;
    }
    return !isStoppedTurn(lastTurn, runs, now);
  });
}

// 이 대화의 실행 가운데, 끝났는데 대화에 차례를 남기지 못한 것
export function getLostRuns(
  runs: WorkflowRun[],
  workspaceName: string,
  threadId: string,
  turns: Turn[],
): WorkflowRun[] {
  const title = `claude-workspace ${workspaceName}/${threadId}`;
  const threadRuns = runs.filter((run) => run.display_title === title);
  return threadRuns.filter((run) => run.status === "completed" && !hasTurnOfRun(turns, run));
}

// 이 대화의 실행이 떴지만 아직 대화에 차례가 생기지 않았는지
export function isStartingInThread(
  busyRun: WorkflowRun | null,
  threadId: string,
  turns: Turn[],
): boolean {
  if (busyRun === null || !busyRun.display_title.endsWith(`/${threadId}`)) {
    return false;
  }
  return !hasTurnOfRun(turns, busyRun);
}

function hasTurnOfRun(turns: Turn[], run: WorkflowRun): boolean {
  return turns.some((turn) => turn.run === run.id);
}

// 이슈 초안의 앞뒤를 알리는 꼬리표 한 줄. 예: <issue>, </issue>, <current-issue>
const DRAFT_TAG_LINE = /^[ \t]*<(\/?)(issue|current-issue)>[ \t]*$/gm;
const DRAFT_LABELS: Record<string, string> = {
  issue: "이슈 초안",
  "current-issue": "지금 이슈 내용",
};

// 꼬리표를 구분선과 이름으로 바꾼다
// 꼬리표 줄이 글과 붙어 있으면 마크다운이 그 안의 제목과 목록을 그리지 않는다
export function makeTurnMarkdown(text: string): string {
  return text.replace(DRAFT_TAG_LINE, (_line, slash, tag) => {
    const isEnd = slash === "/";
    if (isEnd) {
      return "\n\n---\n\n";
    }
    return `\n\n---\n\n**${DRAFT_LABELS[tag]}**\n\n`;
  });
}
