import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { MarkdownView } from "@/components/ui/markdown";
import { ISSUES_PATH, NEW_ISSUE_PATH } from "@/config/dashboard";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetReadme } from "@/features/dashboard/hooks/use-get-readme";
import { type IssueCard as IssueCardData, type PersonItem, Stage } from "@/features/dashboard/types/stage";
import { ACTIVE_STAGES, createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/app/routes/home.module.css";

const PERSON_PATH: string = "/issues/person";

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const readmeQuery: UseQueryResult<string, Error> = useGetReadme();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const activeCards: IssueCardData[] = cards.filter((card: IssueCardData) => ACTIVE_STAGES.includes(card.state.stage));
  const queueCards: IssueCardData[] = cards.filter((card: IssueCardData) => card.state.stage === Stage.QUEUE);
  const people: PersonItem[] = personItems(cards);
  return (
    <section>
      <PageHeader title="홈" description="Claude 에게 맡긴 이슈가 지금 어디까지 왔는지 보는 곳이에요. 새 이슈를 바로 맡길 수 있어요.">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <section aria-labelledby="home-active">
        <h3 id="home-active">지금 처리 중인 이슈 <span className={styles.count}>{activeCards.length}</span></h3>
        {activeCards.length === 0
          ? (
            <div className={styles.empty}>
              <p>지금 처리 중인 이슈가 없어요.</p>
              <p className="caption">이슈를 맡기면 일꾼, 테스터, 리뷰어가 차례로 일하는 모습을 여기에서 볼 수 있어요.</p>
            </div>
          )
          : (
            <div className={styles.cards}>
              {activeCards.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}
            </div>
          )}
        <ul className={styles.summary}>
          <li>
            <span>대기 중인 이슈</span>
            <strong className="num">{queueCards.length}개</strong>
            <Link to={ISSUES_PATH}>이슈 모두 보기</Link>
          </li>
          <li data-attention={people.length > 0 ? "" : undefined}>
            <span>사람 확인이 필요한 이슈</span>
            <strong className="num">{people.length}개</strong>
            <Link to={PERSON_PATH}>확인하러 가기</Link>
          </li>
        </ul>
      </section>
      {readmeQuery.isSuccess
        ? (
          <section className={styles.readmeSection} aria-labelledby="home-readme">
            <h3 id="home-readme">저장소 소개</h3>
            <p className="caption">저장소의 README 를 그대로 보여 줘요.</p>
            {/* 길면 칸 안에서 스크롤하므로 키보드로도 닿게 한다 */}
            <div className={styles.readme} tabIndex={0} role="region" aria-label="README 내용">
              <MarkdownView text={readmeQuery.data} />
            </div>
          </section>
        )
        : null}
    </section>
  );
}
