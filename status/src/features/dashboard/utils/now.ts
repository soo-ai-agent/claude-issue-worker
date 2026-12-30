import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import {
  MODULE_TEXT,
  findRunRole,
  isWaitingForMerge,
  makeStageSentence,
  findRunTarget,
} from "@/features/dashboard/utils/stage";
import { getRunStatus } from "@/utils/run-status";
import { countMinutesSince } from "@/utils/time";
import { type IssueCard, PersonCause, Progress } from "@/features/dashboard/types";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

export interface NowLine {
  tone: StatusTone;
  label: string;
  text: string;
  lastRunTexts: string[] | null;
  issueNumber: number | null;
}

// 줄 앞의 배지와 급한 차례. order 가 작을수록 급하다
interface NowBadge {
  order: number;
  tone: StatusTone;
  label: string;
}

// 사람이 할 일을 도는 일보다 먼저 알린다. 홈의 한 줄 현황과 같은 차례다
const BADGE_BY_PROGRESS: Record<Progress, NowBadge> = {
  [Progress.NEEDS_PERSON]: { order: 0, tone: StatusTone.FAILED, label: "사람 확인" },
  [Progress.RUNNING]: { order: 2, tone: StatusTone.RUNNING, label: "도는 중" },
  [Progress.LIMITED]: { order: 3, tone: StatusTone.WAITING, label: "한도 대기" },
  [Progress.WAITING]: { order: 4, tone: StatusTone.WAITING, label: "기다림" },
};

// 병합 대기는 진행으로는 「기다림」이지만 사람이 병합해야 끝나므로 사람 확인 바로 다음에 둔다
const MERGE_BADGE: NowBadge = { order: 1, tone: StatusTone.WAITING, label: "병합 대기" };

function getNowBadge(card: IssueCard, personGuides: Map<number, PersonGuideWithReason>): NowBadge {
  // 답을 남긴 이슈는 라벨로는 멈춤이지만 사람이 할 일이 없다. 「내가 할 일」에서도 뺀다
  const cause = personGuides.get(card.issue.number)?.guide.cause;
  if (cause === PersonCause.REPLIED) {
    return BADGE_BY_PROGRESS[Progress.WAITING];
  }
  return isWaitingForMerge(card.state) ? MERGE_BADGE : BADGE_BY_PROGRESS[card.state.progress];
}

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

// 가장 나중에 끝난 역할 실행을 말로 적는다. 예: ["리뷰어", "PR #4", "성공", "5분 전"]
function findLastRunTexts(runs: WorkflowRun[]): string[] | null {
  const finishedRuns = runs.filter(
    (run) => findRunRole(run) !== null && run.status === "completed",
  );
  if (finishedRuns.length === 0) {
    return null;
  }
  const newestFirst = finishedRuns.toSorted((left, right) =>
    right.updated_at.localeCompare(left.updated_at),
  );
  const lastRun = newestFirst[0];
  const role = findRunRole(lastRun);
  const texts = [
    role === null ? null : MODULE_TEXT[role],
    findRunTarget(lastRun),
    getRunStatus(lastRun).label,
    makeAgoText(countMinutesSince(lastRun.updated_at)),
  ];
  return texts.filter((text) => text !== null);
}

// 열린 이슈 가운데 가장 급한 하나를 한 줄로 적는다. 열린 이슈가 없으면 「쉬는 중」 한 줄이다
export function makeNowLine(
  openCards: IssueCard[],
  runs: WorkflowRun[],
  personGuides: Map<number, PersonGuideWithReason>,
): NowLine {
  if (openCards.length === 0) {
    return {
      tone: StatusTone.IDLE,
      label: "쉬는 중",
      text: "맡은 이슈가 없어요.",
      lastRunTexts: findLastRunTexts(runs),
      issueNumber: null,
    };
  }

  const urgentFirst = openCards.toSorted(
    (left, right) => getNowBadge(left, personGuides).order - getNowBadge(right, personGuides).order,
  );
  const card = urgentFirst[0];
  const { number, title } = card.issue;
  const badge = getNowBadge(card, personGuides);
  // 사람이 봐야 하는 이슈는 코멘트에서 읽은 까닭을 보여 준다
  const guide = personGuides.get(number)?.guide;
  const sentence = guide?.whatHappened ?? makeStageSentence(card.state);
  return {
    tone: badge.tone,
    label: badge.label,
    text: `#${number} ${title} — ${sentence}`,
    lastRunTexts: null,
    issueNumber: number,
  };
}
