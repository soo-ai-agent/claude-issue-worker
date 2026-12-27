import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import { Stage, type IssueCard, Progress } from "@/features/dashboard/types";
import { StatusTone } from "@/types/shared";

export interface HomeHeadline {
  tone: StatusTone;
  label: string;
  text: string;
}

// 홈 맨 위의 한 줄. 위에서부터 먼저 맞는 것 하나를 고른다
export function makeHomeHeadline(cards: IssueCard[], isAutomationOn: boolean | null): HomeHeadline {
  const openCards = cards.filter((card) => card.state.stage !== Stage.CLOSED);
  const queuedCount = openCards.filter((card) => card.state.stage === Stage.QUEUE).length;

  if (isAutomationOn === false && queuedCount === 0) {
    return { tone: StatusTone.IDLE, label: "꺼짐", text: "자동화가 꺼져 있어요." };
  }
  if (isAutomationOn === false) {
    return {
      tone: StatusTone.IDLE,
      label: "꺼짐",
      text: `자동화가 꺼져 있어 대기 중인 이슈 ${queuedCount}개를 맡지 않아요.`,
    };
  }

  const isLimited = openCards.some((card) => card.state.progress === Progress.LIMITED);
  if (isLimited) {
    return {
      tone: StatusTone.WAITING,
      label: "한도 대기",
      text: "사용량 한도에 걸려 쉬고 있어요. 한도가 풀리면 스스로 이어서 해요.",
    };
  }

  const personCards = openCards.filter((card) => card.state.progress === Progress.NEEDS_PERSON);
  if (personCards.length > 0) {
    return {
      tone: StatusTone.FAILED,
      label: "사람 확인",
      text: `사람 확인이 필요한 이슈가 ${personCards.length}개 있어요.`,
    };
  }

  const runningCard = openCards.find((card) => card.state.progress === Progress.RUNNING);
  if (runningCard !== undefined) {
    const roleName = MODULE_TEXT[runningCard.state.stage];
    return {
      tone: StatusTone.RUNNING,
      label: "도는 중",
      text: `#${runningCard.issue.number} 이슈에서 ${roleName} 실행이 돌고 있어요.`,
    };
  }

  const isWaitingMerge = openCards.some((card) => card.state.stage === Stage.MERGE);
  if (isWaitingMerge) {
    return { tone: StatusTone.WAITING, label: "병합 대기", text: "통과한 PR 이 병합을 기다려요." };
  }
  if (queuedCount > 0) {
    return {
      tone: StatusTone.WAITING,
      label: "대기",
      text: `대기 중인 이슈 ${queuedCount}개가 착수를 기다려요.`,
    };
  }
  if (openCards.length > 0) {
    return { tone: StatusTone.WAITING, label: "기다림", text: "다음 실행을 기다려요." };
  }
  return {
    tone: StatusTone.OK,
    label: "쉬는 중",
    text: "맡은 일을 모두 마쳤어요. 새 이슈를 맡겨 보세요.",
  };
}
