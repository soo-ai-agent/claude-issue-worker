import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/dashboard";
import { type IssueCard, Stage } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "@styles/features/dashboard/components/automation-flow.module.css";

const STAGE_DESCRIPTION: Record<Stage, string> = {
  [Stage.QUEUE]: "claude 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘겨요. 한 번에 한 이슈만 맡겨요.",
  [Stage.WORK]: "코드를 고쳐 브랜치에 올리고 PR 을 만들어요.",
  [Stage.TEST]: "완료 기준으로 테스트를 쓰고 돌려요. 실패하면 일꾼을 다시 불러요.",
  [Stage.REVIEW]: "완료 기준과 구현을 대조해요. 고칠 곳이 있으면 일꾼을 다시 불러요.",
  [Stage.CI]: "PR 의 CI 를 봐요. 실패하면 일꾼에게 고치게 하고, 통과하면 병합 관문을 봐요.",
  [Stage.MERGE]: "관문 결과를 보고 사람이 병합하면 이슈가 닫혀요. 자동 병합을 켜면 관문을 지난 PR 은 엔진이 병합해요.",
  [Stage.CLOSED]: "병합되거나 사람이 닫은 이슈예요. 최근 30개까지 보여요.",
  [Stage.PERSON]: "재작업이 상한(.github/claude.yml 의 CLAUDE_MAX_ROUNDS, 기본 3번)을 넘거나 실행이 실패하면 멈추고 사람을 기다려요.",
};

// 홈에서는 시작 전과 닫힘의 이슈를 아래 구획(다음 차례, 최근 끝난 일)이 보여 준다. 여기서는 수만 보여 준다
const COUNT_ONLY_STAGES: readonly Stage[] = [Stage.QUEUE, Stage.CLOSED];

function FlowStep({ stage, cards, countOnly }: { stage: Stage; cards: readonly IssueCard[]; countOnly: boolean }): JSX.Element {
  const stageCards: IssueCard[] = cards.filter((card: IssueCard) => card.state.stage === stage);
  return (
    <li className={styles.step} data-busy={stageCards.length > 0}>
      <span className={styles.module}>{MODULE_TEXT[stage]}</span>
      <h4 className={styles.stage}>{STAGE_TEXT[stage]} <span className={styles.count}>{stageCards.length}</span></h4>
      <p className={styles.description}>{STAGE_DESCRIPTION[stage]}</p>
      <ul className={styles.issues}>
        {(countOnly ? [] : stageCards).map((card: IssueCard) => (
          <li key={card.issue.number}>
            <Link to={issuePath(card.issue.number, "overview")} data-progress={card.state.progress}>
              #{card.issue.number} {card.issue.title}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * 이슈가 지나는 단계마다 누가 무엇을 하는지와, 지금 그 단계에 있는 이슈를 그립니다.
 *
 * @param compact - 참이면 시작 전과 닫힘 단계는 이슈 목록 없이 수만 보여 줘요(홈).
 */
export function AutomationFlow({ cards, compact = false }: { cards: readonly IssueCard[]; compact?: boolean }): JSX.Element {
  return (
    <ol className={styles.flow}>
      {FLOW_STAGES.map((stage: Stage) => (
        <FlowStep key={stage} stage={stage} cards={cards} countOnly={compact && COUNT_ONLY_STAGES.includes(stage)} />
      ))}
    </ol>
  );
}
