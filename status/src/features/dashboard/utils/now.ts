import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { MODULE_TEXT, roleOfRun, stageSentence, targetOfRun } from "@/features/dashboard/utils/stage";
import { statusOfRun } from "@/utils/run-status";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";
import { minutesSince } from "@/utils/time";

/** "지금" 줄 하나. 이슈가 있으면 그 이슈로 이어요. */
export interface NowLine {
  readonly tone: StatusTone;
  readonly label: string;
  readonly text: string;
  // 쉬는 중일 때 마지막 역할 실행. 예: "리뷰어 · PR #4 · 성공 · 5분 전". 데이터 색으로 따로 그리려고 문구와 나눠 둔다
  // 마지막 실행의 값들(역할, 대상, 결과, 시각). 화면이 값마다 데이터 색을 입히고 · 로 잇는다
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

/** 지난 시간을 분, 시간, 날로 짧게 씁니다. 예: "5분 전", "2시간 전", "3일 전". */
export function agoText(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}분 전`;
  }
  if (minutes < 24 * 60) {
    return `${Math.floor(minutes / 60)}시간 전`;
  }
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

/**
 * 엔진이 지금 무엇을 하는지 한 줄씩 돌려줘요. 도는 실행, 사람 확인, 기다림 순이에요.
 * 맡은 이슈가 하나도 없으면 쉬는 중이라는 한 줄과 마지막 역할 실행을 돌려줘요.
 *
 * @param cards - 보드의 이슈 카드.
 * @param runs - 보드의 실행 목록.
 * @param sentences - 사람에게 하는 부탁 문장(코멘트를 읽어 좁힌 것). 이슈 번호로 찾고, 없는 이슈는 라벨만 본 문장을 쓴다.
 * @returns 화면 위 "지금" 막대에 그릴 줄.
 */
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
  // 대상을 못 찾은 실행은 대상 칸을 빼고 적는다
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
