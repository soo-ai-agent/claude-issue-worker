import { getRoleRuns } from "@/features/dashboard/utils/issue-runs";
import { ROLE_TEXT } from "@/features/dashboard/utils/stage";
import { Stage, type IssueCard, Progress } from "@/features/dashboard/types";
import { WorkflowState, makeWorkflowChecks, type WorkflowCheck } from "@/features/settings/utils/install-workflows";
import { SecretState, type InstallCheck } from "@/lib/github/setup";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

export interface HomeHeadline {
  tone: StatusTone;
  label: string;
  text: string;
}

export function makeHomeHeadline(cards: readonly IssueCard[], todoCards: readonly IssueCard[], isAutomationOff: boolean): HomeHeadline {
  const openCards: IssueCard[] = cards.filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED);
  const queuedCount: number = openCards.filter((card: IssueCard): boolean => card.state.stage === Stage.QUEUE).length;

  if (isAutomationOff && queuedCount === 0) {
    return { tone: StatusTone.IDLE, label: "꺼짐", text: "자동화가 꺼져 있어요." };
  }
  if (isAutomationOff) {
    return {
      tone: StatusTone.IDLE,
      label: "꺼짐",
      text: `자동화가 꺼져 있어 대기 중인 이슈 ${queuedCount}개를 맡지 않아요.`,
    };
  }

  if (todoCards.length > 0) {
    const hasStoppedCard: boolean = todoCards.some((card: IssueCard): boolean => card.state.progress === Progress.NEEDS_PERSON);
    return {
      tone: hasStoppedCard ? StatusTone.FAILED : StatusTone.WAITING,
      label: hasStoppedCard ? "사람 확인" : "병합 대기",
      text: `내가 할 일이 ${todoCards.length}개 있어요.`,
    };
  }

  const runningCard: IssueCard | undefined = openCards.find((card: IssueCard): boolean => card.state.progress === Progress.RUNNING);
  if (runningCard !== undefined) {
    const { state }: IssueCard = runningCard;
    const isInLine: boolean = state.progress === Progress.RUNNING && state.isInLine;
    const runText: string = isInLine ? "차례를 기다려요" : "돌고 있어요";
    return {
      tone: StatusTone.RUNNING,
      label: "도는 중",
      text: `#${runningCard.issue.number} 이슈에서 ${ROLE_TEXT[state.stage]} 실행이 ${runText}.`,
    };
  }

  const isLimited: boolean = openCards.some((card: IssueCard): boolean => card.state.progress === Progress.LIMITED);
  if (isLimited) {
    return {
      tone: StatusTone.WAITING,
      label: "한도 대기",
      text: "사용량 한도에 걸려 쉬고 있어요. 한도가 풀리면 스스로 이어서 해요.",
    };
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
  if (cards.length === 0) {
    return {
      tone: StatusTone.IDLE,
      label: "쉬는 중",
      text: "아직 맡긴 이슈가 없어요. 첫 이슈를 맡겨 보세요.",
    };
  }
  return {
    tone: StatusTone.OK,
    label: "쉬는 중",
    text: "맡은 일을 모두 마쳤어요. 새 이슈를 맡겨 보세요.",
  };
}

export function makeInstallProblem(install: InstallCheck, runs: readonly WorkflowRun[]): string {
  const checks: WorkflowCheck[] = makeWorkflowChecks(install.workflows);
  const missingChecks: WorkflowCheck[] = checks.filter((check: WorkflowCheck): boolean => check.workflow.isRequired && check.state === WorkflowState.MISSING);
  if (missingChecks.length > 0) {
    return `엔진을 돌리는 데 꼭 필요한 파일 ${missingChecks.length}개가 없어요.`;
  }
  // GitHub 은 조직 Secret 으로 넣은 로그인 키를 저장소의 목록에 보여 주지 않는다
  const hasRoleRun: boolean = getRoleRuns(runs).length > 0;
  if (install.secret === SecretState.MISSING && !hasRoleRun) {
    return "Claude 로그인 키가 이 저장소에 보이지 않아요. 넣었는지 확인해 주세요.";
  }
  return "";
}
