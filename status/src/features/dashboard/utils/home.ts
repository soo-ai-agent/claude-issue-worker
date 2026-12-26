import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import { StatusTone } from "@/types/status-tone";

/** 홈 맨 위의 한 문장 판정입니다. 사람이 먼저 알아야 할 것부터 고릅니다. */
export interface HomeHeadline {
  readonly tone: StatusTone;
  readonly label: string;
  readonly text: string;
}

/**
 * 지금 전체 상태를 한 문장으로 고릅니다. 꺼짐 → 한도 → 사람 확인 → 도는 중 → 대기 → 쉼 순으로 먼저 걸리는 것을 씁니다.
 *
 * @param cards - 보드의 이슈 카드.
 * @param isAutomationOn - 착수 워크플로가 켜져 있는지. 모르면 null.
 */
export function homeHeadline(cards: readonly IssueCard[], isAutomationOn: boolean | null): HomeHeadline {
  const open: IssueCard[] = cards.filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED);
  const queued: number = open.filter((card: IssueCard): boolean => card.state.stage === Stage.QUEUE).length;
  if (isAutomationOn === false) {
    return {
      tone: StatusTone.IDLE,
      label: "꺼짐",
      text: queued === 0 ? "자동화가 꺼져 있어요." : `자동화가 꺼져 있어 대기 중인 이슈 ${queued}개를 맡지 않아요.`,
    };
  }
  if (open.some((card: IssueCard): boolean => card.state.progress === Progress.LIMITED)) {
    return { tone: StatusTone.WAITING, label: "한도 대기", text: "사용량 한도에 걸려 쉬고 있어요. 한도가 풀리면 스스로 이어서 해요." };
  }
  const people: number = open.filter((card: IssueCard): boolean => card.state.progress === Progress.NEEDS_PERSON).length;
  if (people > 0) {
    return { tone: StatusTone.FAILED, label: "사람 확인", text: `사람 확인이 필요한 이슈가 ${people}개 있어요.` };
  }
  const running: IssueCard | null = open.find((card: IssueCard): boolean => card.state.progress === Progress.RUNNING) ?? null;
  if (running !== null) {
    return { tone: StatusTone.RUNNING, label: "도는 중", text: `#${running.issue.number} 이슈에서 ${MODULE_TEXT[running.state.stage]} 실행이 돌고 있어요.` };
  }
  if (open.some((card: IssueCard): boolean => card.state.stage === Stage.MERGE)) {
    return { tone: StatusTone.WAITING, label: "병합 대기", text: "통과한 PR 이 병합을 기다려요." };
  }
  if (queued > 0) {
    return { tone: StatusTone.WAITING, label: "대기", text: `대기 중인 이슈 ${queued}개가 착수를 기다려요.` };
  }
  if (open.length > 0) {
    return { tone: StatusTone.WAITING, label: "기다림", text: "다음 실행을 기다려요." };
  }
  return { tone: StatusTone.OK, label: "쉬는 중", text: "맡은 일을 모두 마쳤어요. 새 이슈를 맡겨 보세요." };
}
