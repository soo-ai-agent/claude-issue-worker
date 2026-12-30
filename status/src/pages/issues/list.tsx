// 이슈 「목록」 화면. 이슈를 표로 보여 주고, 표에서 바로 닫을 수 있다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import tableStyles from "@/components/ui/data-table.module.css";
import { DueDate } from "@/components/ui/due-date";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { NEW_ISSUE_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue-list/issue-list.module.css";
import { LoosePullRequests } from "@/features/dashboard/components/issue-list/loose-pull-requests";
import { useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type IssueCard, Stage } from "@/features/dashboard/types";
import {
  PERSON_ACTION_TEXT,
  type PersonGuide,
  findPersonActionPath,
} from "@/features/dashboard/utils/person";
import {
  STAGE_TEXT,
  getPullRequestsWithoutCard,
  makeIssueCards,
  makeStageSentence,
} from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import { boardOptions } from "@/lib/github/board";
import type { Issue, PullRequest } from "@/types/github";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function IssueListRoute() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  const closing = useChangeIssue().close;
  // 닫을지 다시 묻고 있는 이슈
  const [askedIssue, setAskedIssue] = useState<Issue | null>(null);
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards = makeIssueCards(boardQuery.data);
  const loosePullRequests = getPullRequestsWithoutCard(boardQuery.data.pullRequests, cards);

  function closeDialog() {
    setAskedIssue(null);
  }

  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {closing.error !== null && <QueryErrorNotice error={closing.error} />}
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
                <span className="sr-only">동작</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card) => (
              <IssueRow
                key={card.issue.number}
                card={card}
                guide={personGuides.get(card.issue.number)?.guide}
                onClose={() => setAskedIssue(card.issue)}
              />
            ))}
          </tbody>
        </table>
        {cards.length === 0 && (
          <div className={tableStyles.empty}>
            <p>아직 이슈가 없어요.</p>
            <p>
              <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
            </p>
          </div>
        )}
      </div>
      {loosePullRequests.length > 0 && <LoosePullRequests pullRequests={loosePullRequests} />}
      {askedIssue !== null && (
        <CloseIssueDialog
          issue={askedIssue}
          isPending={closing.isPending}
          onConfirm={() => closing.mutate(askedIssue.number, { onSettled: closeDialog })}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

interface IssueRowProps {
  card: IssueCard;
  // 사람이 할 일이 있는 이슈만 있다
  guide: PersonGuide | undefined;
  onClose: () => void;
}

function IssueRow({ card, guide, onClose }: IssueRowProps) {
  const { issue, pullRequest, state } = card;
  const isClosed = state.stage === Stage.CLOSED;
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
      <td className={`${tableStyles.wrap} ${styles.sentence}`}>
        {isClosed ? <NoValue /> : (guide?.whatHappened ?? makeStageSentence(state))}
      </td>
      <td className={tableStyles.number}>
        <PullRequestLink pullRequest={pullRequest} />
      </td>
      <td>
        <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
      </td>
      <td>
        <time dateTime={issue.updated_at} title={getFullTimeText(issue.updated_at)}>
          {getShortTimeText(issue.updated_at)}
        </time>
      </td>
      <td>
        <div className={tableStyles.actions}>
          {guide !== undefined && <FirstActionLink guide={guide} issueNumber={issue.number} />}
          <Link to={getIssuePath(issue.number, "edit")}>고치기</Link>
          {!isClosed && (
            <Button data-variant="danger" onClick={onClose}>
              닫기
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function PullRequestLink({ pullRequest }: { pullRequest: PullRequest | null }) {
  if (pullRequest === null) {
    return <NoValue />;
  }
  return (
    <a href={pullRequest.html_url} aria-label={`PR #${pullRequest.number} GitHub 에서 보기`}>
      #{pullRequest.number}
    </a>
  );
}

// 사람이 할 일 가운데 첫 번째로 가는 링크. 예: 「테스트 결과 보기」
function FirstActionLink({ guide, issueNumber }: { guide: PersonGuide; issueNumber: number }) {
  if (guide.actions.length === 0) {
    return null;
  }
  const action = guide.actions[0];
  const path = findPersonActionPath(action, issueNumber);
  // 「다시 돌리기」처럼 그 자리에서 누르는 버튼은 개요 탭의 할 일에 있다
  if (path === null) {
    return <Link to={getIssuePath(issueNumber, "overview")}>할 일 보기</Link>;
  }
  return <Link to={path}>{PERSON_ACTION_TEXT[action]}</Link>;
}

interface CloseIssueDialogProps {
  issue: Issue;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

function CloseIssueDialog({ issue, isPending, onConfirm, onClose }: CloseIssueDialogProps) {
  return (
    <ConfirmDialog
      title="이슈를 닫을까요?"
      confirmLabel="이슈 닫기"
      isPending={isPending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <p>
        #{issue.number} {issue.title}
      </p>
      <p>
        닫으면 자동화가 이 이슈에 새 작업을 시작하지 않고, 열린 PR 은 바로 닫고 브랜치를 지워요.
        일꾼이 작업 중이면 끝난 뒤에 닫아요. GitHub 에서 다시 열 수 있어요.
      </p>
    </ConfirmDialog>
  );
}
