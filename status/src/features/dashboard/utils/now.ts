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

export function makeAgoText(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}분 전`;
  }
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)}시간 전`;
  }
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

export function makeNowLines(cards: readonly IssueCard[], runs: readonly WorkflowRun[], sentences: ReadonlyMap<number, string> = new Map()): NowLine[] {
  const open: IssueCard[] = cards
    .filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED)
    .toSorted((a: IssueCard, b: IssueCard): number => ORDER_BY_PROGRESS[a.state.progress] - ORDER_BY_PROGRESS[b.state.progress]);
  if (open.length > 0) {
    return open.map((card: IssueCard): NowLine => ({
      ...BADGE_BY_PROGRESS[card.state.progress],
      text: `#${card.issue.number} ${card.issue.title} — ${sentences.get(card.issue.number) ?? makeStageSentence(card.state)}`,
      lastRunTexts: null,
      issueNumber: card.issue.number,
    }));
  }
  const lastRun: WorkflowRun | undefined = runs
    .filter((run: WorkflowRun): boolean => findRunRole(run) !== null && run.status === "completed")
    .toSorted((a: WorkflowRun, b: WorkflowRun): number => b.updated_at.localeCompare(a.updated_at))[0];
  const lastRunTexts: string[] | null = lastRun === undefined
    ? null
    : [
      MODULE_TEXT[findRunRole(lastRun) as Stage],
      findRunTarget(lastRun),
      getRunStatus(lastRun).label,
      makeAgoText(countMinutesSince(lastRun.updated_at)),
    ].filter((part: string | null): part is string => part !== null);
  return [{ tone: StatusTone.IDLE, label: "쉬는 중", text: "맡은 이슈가 없어요.", lastRunTexts: lastRunTexts, issueNumber: null }];
}
