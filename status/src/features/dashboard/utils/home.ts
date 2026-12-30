import { getIssuePath } from "@/config/paths";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import { type PersonLink, makePersonLinks } from "@/features/dashboard/utils/person-links";
import { MODULE_TEXT, findRunRole, getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import { Stage, type IssueCard, Progress } from "@/features/dashboard/types";
import { WorkflowState, makeWorkflowChecks } from "@/features/settings/utils/install-workflows";
import type { InstallCheck } from "@/lib/github/setup";
import type { WorkflowRun } from "@/types/github";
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

  // 아래 「내가 할 일」 목록과 같은 수를 적는다
  const todoCards = getCardsNeedingPerson(openCards);
  if (todoCards.length > 0) {
    // 병합만 남았으면 멈춘 것이 아니므로 배지를 달리한다
    const hasStoppedCard = todoCards.some((card) => card.state.progress === Progress.NEEDS_PERSON);
    return {
      tone: hasStoppedCard ? StatusTone.FAILED : StatusTone.WAITING,
      label: hasStoppedCard ? "사람 확인" : "병합 대기",
      text: `내가 할 일이 ${todoCards.length}개 있어요.`,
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
  // 닫힌 이슈도 없으면 아직 아무것도 맡기지 않은 저장소다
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

// 홈의 「내가 할 일」 한 건에 두는 버튼 하나. 할 일이 없다고 알리는 안내면 null 이다
export function findFirstTodoLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const firstAction = guide.actions[0];
  const links = makePersonLinks([firstAction], issueNumber, undefined);
  if (links.length > 0) {
    return links[0];
  }
  // 「다시 돌리기」처럼 그 자리에서 누르는 버튼은 이슈 개요의 할 일에 있다
  return { label: "할 일 보기", path: getIssuePath(issueNumber, "overview"), state: null };
}

// 엔진을 돌리는 데 확실히 빠진 것을 한 문장으로 적는다. 없으면 null 이다.
// 꺼진 것은 세지 않는다. 사람이 자동화를 일부러 끈 것일 수 있고, 그때는 한 줄 현황이 「꺼짐」으로 알린다
export function findInstallProblem(install: InstallCheck, runs: WorkflowRun[]): string | null {
  const checks = makeWorkflowChecks(install.workflows);
  const missingChecks = checks.filter(
    (check) => check.workflow.isRequired && check.state === WorkflowState.MISSING,
  );
  if (missingChecks.length > 0) {
    return `엔진을 돌리는 데 꼭 필요한 파일 ${missingChecks.length}개가 없어요.`;
  }
  // 조직 Secret 으로 넣은 로그인 키는 저장소에서 보이지 않는다.
  // 그래서 로그인 키를 쓰는 역할(일꾼, 테스터, 리뷰어)이 한 번도 돌지 않았을 때만 묻는다
  const hasRoleRun = runs.some((run) => findRunRole(run) !== null);
  if (install.hasSecret === false && !hasRoleRun) {
    return "Claude 로그인 키가 이 저장소에 보이지 않아요. 넣었는지 확인해 주세요.";
  }
  return null;
}
