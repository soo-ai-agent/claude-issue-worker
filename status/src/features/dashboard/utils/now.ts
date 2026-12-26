import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { MODULE_TEXT, roleOfRun, stageSentence, targetOfRun } from "@/features/dashboard/utils/stage";
import { statusOfRun } from "@/utils/run-status";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";
import { minutesSince } from "@/utils/time";

export interface NowLine {
  readonly tone: StatusTone;
  readonly label: string;
  readonly text: string;
  readonly lastRun: readonly string[] | null;
  readonly issueNumber: number | null;
}

const ORDER: Record<Progress, number> = {
  [Progress.RUNNING]: 0,
  [Progress.NEEDS_PERSON]: 1,
  [Progress.LIMITED]: 2,
  [Progress.WAITING]: 3,
};

const BADGE: Record<Progress, { tone: StatusTone; label: string }> = {
  [Progress.RUNNING]: { tone: StatusTone.RUNNING, label: "도는 중" },
  [Progress.NEEDS_PERSON]: { tone: StatusTone.FAILED, label: "사람 확인" },
  [Progress.LIMITED]: { tone: StatusTone.WAITING, label: "한도 대기" },
  [Progress.WAITING]: { tone: StatusTone.WAITING, label: "기다림" },
};

export function agoText(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}분 전`;
  }
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)}시간 전`;
  }
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

export function nowLines(cards: readonly IssueCard[], runs: readonly WorkflowRun[], sentences: ReadonlyMap<number, string> = new Map()): NowLine[] {
  const open: IssueCard[] = cards
    .filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED)
    .toSorted((a: IssueCard, b: IssueCard): number => ORDER[a.state.progress] - ORDER[b.state.progress]);
  if (open.length > 0) {
    return open.map((card: IssueCard): NowLine => ({
      ...BADGE[card.state.progress],
      text: `#${card.issue.number} ${card.issue.title} — ${sentences.get(card.issue.number) ?? stageSentence(card.state)}`,
      lastRun: null,
      issueNumber: card.issue.number,
    }));
  }
  const last: WorkflowRun | undefined = runs
    .filter((run: WorkflowRun): boolean => roleOfRun(run) !== null && run.status === "completed")
    .toSorted((a: WorkflowRun, b: WorkflowRun): number => b.updated_at.localeCompare(a.updated_at))[0];
  const lastRun: string[] | null = last === undefined
    ? null
    : [
      MODULE_TEXT[roleOfRun(last) as Stage],
      targetOfRun(last),
      statusOfRun(last).label,
      agoText(minutesSince(last.updated_at)),
    ].filter((part: string | null): part is string => part !== null);
  return [{ tone: StatusTone.IDLE, label: "쉬는 중", text: "맡은 이슈가 없어요.", lastRun: lastRun, issueNumber: null }];
}
