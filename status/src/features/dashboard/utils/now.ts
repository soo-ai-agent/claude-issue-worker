import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { MODULE_TEXT, findRunRole, makeStageSentence, findRunTarget } from "@/features/dashboard/utils/stage";
import { getRunStatus } from "@/utils/run-status";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";
import { countMinutesSince } from "@/utils/time";

export interface NowLine {
  readonly tone: StatusTone;
  readonly label: string;
  readonly text: string;
  readonly lastRunTexts: readonly string[] | null;
  readonly issueNumber: number | null;
}

const ORDER_BY_PROGRESS: Record<Progress, number> = {
  [Progress.RUNNING]: 0,
  [Progress.NEEDS_PERSON]: 1,
  [Progress.LIMITED]: 2,
  [Progress.WAITING]: 3,
};

const BADGE_BY_PROGRESS: Record<Progress, { tone: StatusTone; label: string }> = {
  [Progress.RUNNING]: { tone: StatusTone.RUNNING, label: "도는 중" },
  [Progress.NEEDS_PERSON]: { tone: StatusTone.FAILED, label: "사람 확인" },
  [Progress.LIMITED]: { tone: StatusTone.WAITING, label: "한도 대기" },
  [Progress.WAITING]: { tone: StatusTone.WAITING, label: "기다림" },
};

const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;

export function makeAgoText(minutes: number): string {
  if (minutes < HOUR_MINUTES) {
    return `${minutes}분 전`;
  }
  if (minutes < DAY_MINUTES) {
    return `${Math.floor(minutes / HOUR_MINUTES)}시간 전`;
  }
  return `${Math.floor(minutes / DAY_MINUTES)}일 전`;
}

function findLastRunTexts(runs: readonly WorkflowRun[]): string[] | null {
  const lastRun = runs
    .filter((run) => findRunRole(run) !== null && run.status === "completed")
    .toSorted((left, right) => right.updated_at.localeCompare(left.updated_at))[0];
  if (lastRun === undefined) {
    return null;
  }
  const texts: (string | null)[] = [
    MODULE_TEXT[findRunRole(lastRun) as Stage],
    findRunTarget(lastRun),
    getRunStatus(lastRun).label,
    makeAgoText(countMinutesSince(lastRun.updated_at)),
  ];
  return texts.filter((text) => text !== null);
}

export function makeNowLines(cards: readonly IssueCard[], runs: readonly WorkflowRun[], sentences: ReadonlyMap<number, string> = new Map()): NowLine[] {
  const open = cards
    .filter((card) => card.state.stage !== Stage.CLOSED)
    .toSorted((left, right) => ORDER_BY_PROGRESS[left.state.progress] - ORDER_BY_PROGRESS[right.state.progress]);
  if (open.length > 0) {
    return open.map((card): NowLine => ({
      ...BADGE_BY_PROGRESS[card.state.progress],
      text: `#${card.issue.number} ${card.issue.title} — ${sentences.get(card.issue.number) ?? makeStageSentence(card.state)}`,
      lastRunTexts: null,
      issueNumber: card.issue.number,
    }));
  }
  return [{ tone: StatusTone.IDLE, label: "쉬는 중", text: "맡은 이슈가 없어요.", lastRunTexts: findLastRunTexts(runs), issueNumber: null }];
}
