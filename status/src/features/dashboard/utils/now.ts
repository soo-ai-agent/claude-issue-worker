import { findRunRole, findRunTarget, type RunTarget } from "@/features/dashboard/utils/issue-runs";
import { type PersonGuideWithReason, isWaitingForMerge } from "@/features/dashboard/utils/person";
import { getCardSentence } from "@/features/dashboard/utils/person-guides";
import { ROLE_TEXT } from "@/features/dashboard/utils/stage";
import { getRunStatus } from "@/utils/run-status";
import { countMinutesSince } from "@/utils/time";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import type { Stage } from "@/features/dashboard/types/stage";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";

export interface NowLine {
  tone: StatusTone;
  label: string;
  text: string;
  lastRunTexts: string[] | null;
  issueNumber: number | null;
}

interface NowBadge {
  order: number;
  tone: StatusTone;
  label: string;
}

const BADGE_BY_PROGRESS: Record<Progress, NowBadge> = {
  [Progress.NEEDS_PERSON]: { order: 0, tone: StatusTone.FAILED, label: "사람 확인" },
  [Progress.RUNNING]: { order: 2, tone: StatusTone.RUNNING, label: "도는 중" },
  [Progress.LIMITED]: { order: 3, tone: StatusTone.WAITING, label: "한도 대기" },
  [Progress.WAITING]: { order: 4, tone: StatusTone.WAITING, label: "기다림" },
};

const MERGE_BADGE: NowBadge = { order: 1, tone: StatusTone.WAITING, label: "병합 대기" };

function getNowBadge(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): NowBadge {
  const cause: PersonCause | undefined = personGuides.get(card.issue.number)?.guide.cause;
  if (cause === PersonCause.REPLIED) {
    return BADGE_BY_PROGRESS[Progress.WAITING];
  }
  return isWaitingForMerge(card.state) ? MERGE_BADGE : BADGE_BY_PROGRESS[card.state.progress];
}

const HOUR_MINUTES: number = 60;
const DAY_MINUTES: number = 24 * HOUR_MINUTES;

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
  const finishedRuns: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => findRunRole(run) !== null && run.status === "completed");
  const newestFirst: WorkflowRun[] = finishedRuns.toSorted((left: WorkflowRun, right: WorkflowRun): number => right.updated_at.localeCompare(left.updated_at));
  const lastRun: WorkflowRun | undefined = newestFirst.at(0);
  const role: Stage | null = lastRun === undefined ? null : findRunRole(lastRun);
  if (lastRun === undefined || role === null) {
    return null;
  }

  const texts: string[] = [ROLE_TEXT[role]];
  const target: RunTarget | null = findRunTarget(lastRun);
  if (target !== null) {
    texts.push(`${target.isPullRequest ? "PR" : "이슈"} #${target.number}`);
  }
  texts.push(getRunStatus(lastRun).label, makeAgoText(countMinutesSince(lastRun.updated_at)));
  return texts;
}

export function makeNowLine(openCards: readonly IssueCard[], runs: readonly WorkflowRun[], personGuides: Map<number, PersonGuideWithReason>): NowLine {
  if (openCards.length === 0) {
    return {
      tone: StatusTone.IDLE,
      label: "쉬는 중",
      text: "맡은 이슈가 없어요.",
      lastRunTexts: findLastRunTexts(runs),
      issueNumber: null,
    };
  }

  const urgentFirst: IssueCard[] = openCards.toSorted((left: IssueCard, right: IssueCard): number => getNowBadge(left, personGuides).order - getNowBadge(right, personGuides).order);
  const card: IssueCard = urgentFirst[0];
  const { number, title }: Issue = card.issue;
  const badge: NowBadge = getNowBadge(card, personGuides);
  return {
    tone: badge.tone,
    label: badge.label,
    text: `#${number} ${title} — ${getCardSentence(card, personGuides)}`,
    lastRunTexts: null,
    issueNumber: number,
  };
}
