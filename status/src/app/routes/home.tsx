import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { DueDate } from "@/components/ui/due-date";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH, issuePath } from "@/config/dashboard";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { type IssueCard as IssueCardData, Progress, Stage } from "@/features/dashboard/types/stage";
import { type HomeHeadline, homeHeadline } from "@/features/dashboard/utils/home";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import type { Workflow } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/home.module.css";

// ponytail: 끝난 이슈는 최근 몇 개만. 전부는 이슈 목록에서 본다
const RECENT_DONE_COUNT: number = 3;

interface Tile {
  readonly label: string;
  readonly count: number;
  readonly to: string;
  readonly attention: boolean;
}

/** 사람이 할 일 한 줄. 사람 확인은 개요로, 병합 대기는 PR 탭으로 보낸다 */
function TodoRow({ card }: { card: IssueCardData }): JSX.Element {
  const isMerge: boolean = card.state.stage === Stage.MERGE;
  const reason: string = card.state.progress === Progress.NEEDS_PERSON ? card.state.reason : "리뷰와 CI 를 통과했어요";
  return (
    <li className={styles.todo}>
      <StatusBadge tone={isMerge ? StatusTone.WAITING : StatusTone.FAILED} label={isMerge ? "병합" : "확인"} />
      <span className={styles.todoText}>
        <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
        <span className="data-muted">{reason}</span>
      </span>
      <Link className="button" data-variant="primary" to={issuePath(card.issue.number, isMerge ? "pr" : "overview")}>
        {isMerge ? "PR 보고 병합" : "확인하러 가기"}
      </Link>
    </li>
  );
}

export function HomeRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCardData[] = createCards(boardQuery.data);
  const byStage = (stages: readonly Stage[]): IssueCardData[] =>
    cards.filter((card: IssueCardData) => stages.includes(card.state.stage));
  const active: IssueCardData[] = byStage(ACTIVE_STAGES);
  // 보드는 열린 이슈를 만든 순서로 읽는다. 엔진도 이 순서로 하나씩 맡는다
  const queue: IssueCardData[] = byStage([Stage.QUEUE]);
  const todos: IssueCardData[] = byStage([Stage.PERSON, Stage.MERGE]);
  const done: IssueCardData[] = byStage([Stage.CLOSED]).slice(0, RECENT_DONE_COUNT);
  const isAutomationOn: boolean | null = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const headline: HomeHeadline = homeHeadline(cards, isAutomationOn);
  const idle: NowLine | undefined = nowLines(cards, boardQuery.data.runs).find((line: NowLine) => line.issueNumber === null);
  const tiles: Tile[] = [
    { label: "처리 중", count: active.length, to: ISSUES_FLOW_PATH, attention: false },
    { label: "시작 전", count: queue.length, to: ISSUES_PATH, attention: false },
    { label: "사람 확인", count: byStage([Stage.PERSON]).length, to: ISSUES_PERSON_PATH, attention: true },
    { label: "병합 대기", count: byStage([Stage.CI, Stage.MERGE]).length, to: ISSUES_FLOW_PATH, attention: true },
  ];
  return (
    <section>
      <PageHeader title="홈" description="Claude 에게 맡긴 일이 지금 어떤지 한눈에 봐요.">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />

      <div className={styles.headline} aria-live="polite" data-tone={headline.tone}>
        <StatusBadge tone={headline.tone} label={headline.label} />
        <p className={styles.headlineText}>{headline.text}</p>
        {idle?.lastRun == null
          ? null
          : <p className={styles.lastRun}>마지막 Claude 실행 {idle.lastRun.map((part: string, index: number) => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}</p>}
        <Link className={styles.automation} to="/automation">
          자동화 {isAutomationOn === null ? "상태 보기" : isAutomationOn ? "켜짐" : "꺼짐 · 켜러 가기"}
        </Link>
      </div>

      <ul className={styles.tiles} aria-label="이슈 수">
        {tiles.map((tile: Tile) => (
          <li key={tile.label}>
            <Link className={styles.tile} to={tile.to} data-attention={tile.attention && tile.count > 0 ? "" : undefined}>
              <span>{tile.label}</span>
              <strong className="data">{tile.count}</strong>
            </Link>
          </li>
        ))}
      </ul>

      {todos.length === 0 ? null : (
        <Section title="내가 할 일" description="Claude 가 사람을 기다리고 있어요. 여기만 처리하면 다시 굴러가요." card={false}>
          <ul className={styles.list}>{todos.map((card: IssueCardData) => <TodoRow key={card.issue.number} card={card} />)}</ul>
        </Section>
      )}

      <Section title="지금 처리 중" card={false}>
        {active.length === 0
          ? <EmptyState compact title="지금 도는 일이 없어요." description="대기 중인 이슈가 있으면 다음 착수 때 맡아요." />
          : <div className={styles.cards}>{active.map((card: IssueCardData) => <IssueCard key={card.issue.number} card={card} />)}</div>}
      </Section>

      <Section title="다음 차례" description="먼저 등록한 이슈부터 하나씩 맡아요." card={false}>
        {queue.length === 0
          ? <EmptyState compact title="기다리는 이슈가 없어요." description={<><Link to={NEW_ISSUE_PATH}>새 이슈</Link>를 맡기면 여기에 줄을 서요.</>} />
          : (
            <ol className={styles.list}>
              {queue.map((card: IssueCardData, index: number) => (
                <li key={card.issue.number} className={styles.row}>
                  <span className={styles.order}>{index + 1}</span>
                  <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
                  <DueDate milestone={card.issue.milestone} isOpen />
                </li>
              ))}
            </ol>
          )}
      </Section>

      {done.length === 0 ? null : (
        <Section title="최근 끝난 일" card={false}>
          <ul className={styles.list}>
            {done.map((card: IssueCardData) => (
              <li key={card.issue.number} className={styles.row}>
                <Link to={issuePath(card.issue.number, "overview")}>#{card.issue.number} <span className="data">{card.issue.title}</span></Link>
                <time className="data-muted" dateTime={card.issue.updated_at} title={fullTimeText(card.issue.updated_at)}>{shortTimeText(card.issue.updated_at)}</time>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </section>
  );
}
