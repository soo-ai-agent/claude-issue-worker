import {
  MODULE_TEXT,
  findRunRole,
  makeStageSentence,
  findRunTarget,
} from "@/features/dashboard/utils/stage";
import { getRunStatus } from "@/utils/run-status";
import { countMinutesSince } from "@/utils/time";
import { Stage, type IssueCard, Progress } from "@/features/dashboard/types";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

export interface NowLine {
  tone: StatusTone;
  label: string;
  text: string;
  lastRunTexts: string[] | null;
  issueNumber: number | null;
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

// 가장 나중에 끝난 역할 실행을 말로 적는다. 예: ["리뷰어", "PR #4", "성공", "5분 전"]
export function findLastRunTexts(runs: WorkflowRun[]): string[] | null {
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

// 열린 이슈마다 한 줄씩, 급한 것부터 적는다. 열린 이슈가 없으면 「쉬는 중」 한 줄이다
export function makeNowLines(
  cards: IssueCard[],
  runs: WorkflowRun[],
  sentences: Map<number, string> = new Map(),
): NowLine[] {
  const openCards = cards.filter((card) => card.state.stage !== Stage.CLOSED);
  if (openCards.length === 0) {
    return [
      {
        tone: StatusTone.IDLE,
        label: "쉬는 중",
        text: "맡은 이슈가 없어요.",
        lastRunTexts: findLastRunTexts(runs),
        issueNumber: null,
      },
    ];
  }

  const urgentFirst = openCards.toSorted(
    (left, right) =>
      ORDER_BY_PROGRESS[left.state.progress] - ORDER_BY_PROGRESS[right.state.progress],
  );
  return urgentFirst.map((card) => {
    const { number, title } = card.issue;
    const badge = BADGE_BY_PROGRESS[card.state.progress];
    const sentence = sentences.get(number) ?? makeStageSentence(card.state);
    return {
      tone: badge.tone,
      label: badge.label,
      text: `#${number} ${title} — ${sentence}`,
      lastRunTexts: null,
      issueNumber: number,
    };
  });
}
