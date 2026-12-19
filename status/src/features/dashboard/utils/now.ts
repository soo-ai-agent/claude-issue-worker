import { type IssueCard, Progress, Stage } from "@/features/dashboard/types/stage";
import { MODULE_TEXT, roleOfRun, stageSentence, targetOfRun } from "@/features/dashboard/utils/stage";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { minutesSince } from "@/utils/time";

/** "지금" 줄 하나. 이슈가 있으면 그 이슈로 이어요. */
export interface NowLine {
  readonly tone: StatusTone;
  readonly label: string;
  readonly text: string;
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

/**
 * 엔진이 지금 무엇을 하는지 한 줄씩 돌려줘요. 도는 실행, 사람 확인, 기다림 순이에요.
 * 맡은 이슈가 하나도 없으면 쉬는 중이라는 한 줄과 마지막 역할 실행을 돌려줘요.
 *
 * @param cards - 보드의 이슈 카드.
 * @param runs - 보드의 실행 목록.
 * @returns 화면 위 "지금" 막대에 그릴 줄.
 */
export function nowLines(cards: readonly IssueCard[], runs: readonly WorkflowRun[]): NowLine[] {
  const open: IssueCard[] = cards
    .filter((card: IssueCard) => card.state.stage !== Stage.CLOSED)
    .toSorted((a: IssueCard, b: IssueCard) => ORDER[a.state.progress] - ORDER[b.state.progress]);
  if (open.length > 0) {
    return open.map((card: IssueCard): NowLine => ({
      ...BADGE[card.state.progress],
      text: `#${card.issue.number} ${card.issue.title} — ${stageSentence(card.state)}`,
      issueNumber: card.issue.number,
    }));
  }
  const last: WorkflowRun | undefined = runs
    .filter((run: WorkflowRun) => roleOfRun(run) !== null && run.status === "completed")
    .toSorted((a: WorkflowRun, b: WorkflowRun) => b.updated_at.localeCompare(a.updated_at))[0];
  const lastText: string = last === undefined
    ? ""
    : ` 마지막 실행: ${MODULE_TEXT[roleOfRun(last) as Stage]} · ${targetOfRun(last)} · ${statusOfRun(last).label} · ${minutesSince(last.updated_at)}분 전`;
  return [{ tone: StatusTone.DONE, label: "쉬는 중", text: `맡은 이슈가 없어요.${lastText}`, issueNumber: null }];
}
