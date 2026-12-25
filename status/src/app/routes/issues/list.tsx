import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DueDate } from "@/components/ui/due-date";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { NEW_ISSUE_PATH, issueNumberOfBranch, issuePath } from "@/config/dashboard";
import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetPersonGuides } from "@/features/dashboard/hooks/use-get-person-guides";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { Stage } from "@/features/dashboard/types/stage";
import { PERSON_ACTION_TEXT, type PersonAction, type PersonGuide, type PersonGuideOfDetail, pathOfPersonAction } from "@/features/dashboard/utils/person";
import { STAGE_TEXT, createCards, pullRequestsWithoutCard, stageSentence } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import type { Issue, PullRequest } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/issues/list.module.css";

function IssueRow({ card, guide, onClose }: { card: IssueCard; guide: PersonGuide | undefined; onClose: (issue: Issue) => void }): JSX.Element {
  const issue: Issue = card.issue;
  // 사람이 할 일이 있는 줄은 홈의 「내가 할 일」과 같은 문장을 쓰고, 먼저 할 일로 가는 길을 맨 앞에 둔다
  const firstAction: PersonAction | undefined = guide?.actions[0];
  const firstPath: string | null = firstAction === undefined ? null : pathOfPersonAction(firstAction, issue.number);
  return (
    <tr>
      <td className={styles.number}>#{issue.number}</td>
      <td className={styles.wrap}>
        <Link className={styles.title} to={issuePath(issue.number, "overview")}>{issue.title}</Link>
      </td>
      <td><StatusBadge tone={toneOfStage(card.state)} label={STAGE_TEXT[card.state.stage]} /></td>
      {/* 닫힌 이슈는 단계 배지의 「닫힘」과 같은 말이 되므로 비워 둔다 */}
      <td className={`${styles.wrap} ${own.sentence}`}>{card.state.stage === Stage.CLOSED ? <NoValue /> : guide?.what ?? stageSentence(card.state)}</td>
      <td className={styles.number}>
        {card.pullRequest === null
          ? <NoValue />
          : <a href={card.pullRequest.html_url} aria-label={`PR #${card.pullRequest.number} GitHub 에서 보기`}>#{card.pullRequest.number}</a>}
      </td>
      <td><DueDate milestone={issue.milestone} isOpen={issue.state === "open"} /></td>
      <td>
        <time dateTime={issue.updated_at} title={fullTimeText(issue.updated_at)}>
          {shortTimeText(issue.updated_at)}
        </time>
      </td>
      <td>
        <div className={styles.actions}>
          {firstAction === undefined || firstPath === null ? null : <Link to={firstPath}>{PERSON_ACTION_TEXT[firstAction]}</Link>}
          <Link to={issuePath(issue.number, "edit")}>고치기</Link>
          {card.state.stage === Stage.CLOSED
            ? null
            : <button type="button" data-variant="danger" onClick={(): void => onClose(issue)}>닫기</button>}
        </div>
      </td>
    </tr>
  );
}

/** 위 목록의 PR 칸에 나오지 않는 열린 PR 한 줄이에요. 제목은 GitHub 으로, 이슈는 이 대시보드의 이슈 화면으로 가요. */
function LoosePullRequestRow({ pullRequest }: { pullRequest: PullRequest }): JSX.Element {
  const issueNumber: number | null = issueNumberOfBranch(pullRequest.head.ref);
  return (
    <tr>
      <td className={styles.number}>#{pullRequest.number}</td>
      <td className={styles.wrap}>
        <a className={styles.title} href={pullRequest.html_url} target="_blank" rel="noopener noreferrer">{pullRequest.title}</a>
      </td>
      <td>
        {issueNumber === null
          ? <NoValue />
          : <Link to={issuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>}
      </td>
      <td className={styles.code}>{pullRequest.head.ref} → {pullRequest.base.ref}</td>
    </tr>
  );
}

export function IssueListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = useGetPersonGuides();
  const changeIssue: ChangeIssue = useChangeIssue();
  const close: UseMutationResult<Issue, Error, number> = changeIssue.close;
  // 닫기를 누른 이슈. 확인 창이 열려 있는 동안만 값이 있다
  const [closingIssue, setClosingIssue] = useState<Issue | null>(null);

  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  function closeDialog(): void {
    setClosingIssue(null);
  }

  const cards: IssueCard[] = createCards(boardQuery.data);
  // 이슈에 묶인 PR 은 위 목록의 PR 칸에 있어요. 묶이지 않은 것만 아래에 따로 보여서 같은 PR 이 두 번 나오지 않아요
  const loosePullRequests: PullRequest[] = pullRequestsWithoutCard(boardQuery.data.pullRequests, cards);
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {close.isError ? <QueryErrorNotice error={close.error} /> : null}
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="이슈 목록">
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">단계</th>
              <th scope="col">지금 하는 일</th>
              <th scope="col">PR</th>
              <th scope="col">마감</th>
              <th scope="col">마지막 변경</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {cards.map((card: IssueCard) => <IssueRow key={card.issue.number} card={card} guide={persons.get(card.issue.number)?.guide} onClose={setClosingIssue} />)}
          </tbody>
        </table>
        {cards.length === 0
          ? (
            <div className={styles.empty}>
              <p>아직 이슈가 없어요.</p>
              <p><Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link></p>
            </div>
          )
          : null}
      </div>
      {loosePullRequests.length === 0 ? null : (
        <div className={own.below}>
          <Section
            title="이슈 목록에 없는 열린 PR"
            description="이슈에서 claude 라벨이 빠졌거나 오래전에 닫힌 이슈의 PR 이에요."
            card={false}
          >
            <div className={styles.scroll}>
              <table className={styles.table} aria-label="이슈 목록에 없는 열린 PR">
                <thead>
                  <tr>
                    <th scope="col">번호</th>
                    <th scope="col">제목</th>
                    <th scope="col">이슈</th>
                    <th scope="col">브랜치</th>
                  </tr>
                </thead>
                <tbody>
                  {loosePullRequests.map((pullRequest: PullRequest) => <LoosePullRequestRow key={pullRequest.number} pullRequest={pullRequest} />)}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      )}
      {closingIssue === null ? null : (
        <ConfirmDialog
          title="이슈를 닫을까요?"
          confirmLabel="이슈 닫기"
          isPending={close.isPending}
          onClose={closeDialog}
          onConfirm={(): void => close.mutate(closingIssue.number, { onSettled: closeDialog })}
        >
          <p>#{closingIssue.number} {closingIssue.title}</p>
          <p>닫으면 자동화가 이 이슈에 새 작업을 시작하지 않고, 열린 PR 은 바로 닫고 브랜치를 지워요. 일꾼이 작업 중이면 끝난 뒤에 닫아요. GitHub 에서 다시 열 수 있어요.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
