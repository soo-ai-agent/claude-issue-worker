import type { Board } from "@/types/board";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import { DueDate } from "@/components/ui/due-date";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TimeText } from "@/components/ui/time-text";
import { findIssueNumber } from "@/config/dashboard";
import { NEW_ISSUE_PATH, getIssuePath } from "@/config/paths";
import { CloseIssueDialog } from "@/features/dashboard/components/close-issue-dialog";
import styles from "@/features/dashboard/components/issue-list/issue-list.module.css";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Stage } from "@/features/dashboard/types/stage";
import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { findFirstPersonLink, type PersonLink } from "@/features/dashboard/utils/person-links";
import { STAGE_TEXT, getPullRequestsWithoutCard, makeIssueCards, makeStageSentence } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";

export function IssueListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  const closing: UseMutationResult<Issue, Error, number> = useChangeIssue().close;
  const [askedIssue, setAskedIssue] = useState<Issue | null>(null);
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  const loosePullRequests: PullRequest[] = getPullRequestsWithoutCard(boardQuery.data.pullRequests, cards);

  function closeDialog(): void {
    setAskedIssue(null);
  }

  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {closing.error !== null ? <QueryErrorNotice error={closing.error} /> : <></>}
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="이슈 목록">
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">단계</th>
              <th scope="col">지금 하는 일</th>
              <th scope="col">PR</th>
              <th scope="col">마감</th>
              <th scope="col">마지막 변경</th>
              <th scope="col">
                <span className={baseStyles.srOnly}>동작</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {cards.map(
              (card: IssueCard): JSX.Element => (
                <IssueRow key={card.issue.number} card={card} guide={personGuides.get(card.issue.number)?.guide} onClose={(): void => setAskedIssue(card.issue)} />
              ),
            )}
          </tbody>
        </table>
        {cards.length === 0 ? (
          <div className={tableStyles.empty}>
            <p>아직 이슈가 없어요.</p>
            <p>
              <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
            </p>
          </div>
        ) : (
          <></>
        )}
      </div>
      {loosePullRequests.length > 0 ? <LoosePullRequests pullRequests={loosePullRequests} /> : <></>}
      {askedIssue !== null ? (
        <CloseIssueDialog issue={askedIssue} isPending={closing.isPending} onConfirm={(): void => closing.mutate(askedIssue.number, { onSettled: closeDialog })} onClose={closeDialog} />
      ) : (
        <></>
      )}
    </>
  );
}

interface IssueRowProps {
  card: IssueCard;
  guide: PersonGuide | undefined;
  onClose: () => void;
}

function IssueRow({ card, guide, onClose }: IssueRowProps): JSX.Element {
  const { issue, pullRequest, state }: IssueCard = card;
  const isClosed: boolean = state.stage === Stage.CLOSED;
  return (
    <tr>
      <td className={tableStyles.number}>#{issue.number}</td>
      <td className={tableStyles.wrap}>
        <Link className={tableStyles.title} to={getIssuePath(issue.number, "overview")}>
          {issue.title}
        </Link>
      </td>
      <td>
        <StatusBadge tone={getStageTone(state)} label={STAGE_TEXT[state.stage]} />
      </td>
      <td className={`${tableStyles.wrap} ${styles.sentence}`}>{isClosed ? <NoValue /> : (guide?.whatHappened ?? makeStageSentence(state))}</td>
      <td className={tableStyles.number}>
        <PullRequestLink pullRequest={pullRequest} />
      </td>
      <td>
        <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
      </td>
      <td>
        <TimeText time={issue.updated_at} />
      </td>
      <td>
        <div className={tableStyles.actions}>
          {guide !== undefined ? <FirstActionLink guide={guide} issueNumber={issue.number} /> : <></>}
          <Link to={getIssuePath(issue.number, "edit")}>고치기</Link>
          {!isClosed ? (
            <Button data-variant="danger" onClick={onClose}>
              닫기
            </Button>
          ) : (
            <></>
          )}
        </div>
      </td>
    </tr>
  );
}

function PullRequestLink({ pullRequest }: { pullRequest: PullRequest | null }): JSX.Element {
  if (pullRequest === null) {
    return <NoValue />;
  }
  return (
    <a href={pullRequest.html_url} aria-label={`PR #${pullRequest.number} GitHub 에서 보기`}>
      #{pullRequest.number}
    </a>
  );
}

function FirstActionLink({ guide, issueNumber }: { guide: PersonGuide; issueNumber: number }): JSX.Element {
  const link: PersonLink | null = findFirstPersonLink(guide, issueNumber);
  if (link === null) {
    return <></>;
  }
  return (
    <Link to={link.path} state={link.state}>
      {link.label}
    </Link>
  );
}

function LoosePullRequests({ pullRequests }: { pullRequests: PullRequest[] }): JSX.Element {
  return (
    <div className={styles.below}>
      <Section title="이슈 목록에 없는 열린 PR" description="이슈에서 claude 라벨이 빠졌거나 오래전에 닫힌 이슈의 PR 이에요." card={false}>
        <div className={tableStyles.scroll}>
          <table className={tableStyles.table} aria-label="이슈 목록에 없는 열린 PR">
            <thead>
              <tr>
                <th scope="col">번호</th>
                <th scope="col">제목</th>
                <th scope="col">이슈</th>
                <th scope="col">브랜치</th>
              </tr>
            </thead>
            <tbody>
              {pullRequests.map(
                (pullRequest: PullRequest): JSX.Element => (
                  <PullRequestRow key={pullRequest.number} pullRequest={pullRequest} />
                ),
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

function PullRequestRow({ pullRequest }: { pullRequest: PullRequest }): JSX.Element {
  const issueNumber: number | null = findIssueNumber(pullRequest.head.ref);
  return (
    <tr>
      <td className={tableStyles.number}>#{pullRequest.number}</td>
      <td className={tableStyles.wrap}>
        <a className={tableStyles.title} href={pullRequest.html_url} target="_blank" rel="noopener noreferrer">
          {pullRequest.title}
        </a>
      </td>
      <td>{issueNumber === null ? <NoValue /> : <Link to={getIssuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>}</td>
      <td className={tableStyles.code}>
        {pullRequest.head.ref} → {pullRequest.base.ref}
      </td>
    </tr>
  );
}
