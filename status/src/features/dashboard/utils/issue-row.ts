import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { PersonAnswer } from "@/features/dashboard/types/person-answer";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { type PersonGuide, askText } from "@/features/dashboard/utils/person";
import { pathOfPersonAction } from "@/features/dashboard/utils/person-action";
import { stageSentence } from "@/features/dashboard/utils/stage";

/** 이슈 목록의 한 줄을 만듭니다. 사람이 할 일이 있는 줄은 홈의 「내가 할 일」과 같은 부탁 문장을 쓰고, 추천하는 답으로 가는 길을 맨 앞에 둬요. */
export function issueRowOf(card: IssueCard, guide: PersonGuide | null): IssueRowView {
  return {
    card: card,
    sentence: card.state.stage === Stage.CLOSED ? null : guide === null ? stageSentence(card.state) : askText(guide.ask),
    firstAction: guide === null ? null : firstActionOf(guide, card.issue.number),
  };
}

function firstActionOf(guide: PersonGuide, issueNumber: number): IssueRowAction | null {
  const answer: PersonAnswer | null = guide.answers[0] ?? null;
  return answer === null ? null : { label: answer.does, path: pathOfPersonAction(answer.action, issueNumber) };
}
