import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUE_DRAFT_WORKSPACE, NEW_ISSUE_PATH, issuePath } from "@/config/dashboard";
import { type ChangeIssue, useChangeIssue } from "@/features/dashboard/hooks/use-change-issue";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { Stage } from "@/features/dashboard/types/stage";
import { STAGE_TEXT, createCards, stageSentence } from "@/features/dashboard/utils/stage";
import {
  DRAFT_STATE_TEXT, DRAFT_STATE_TONE, DraftState, type DraftSummary, draftThreadPath, summarizeDrafts,
} from "@/features/dashboard/utils/draft-threads";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import type { Board } from "@/types/dashboard";
import type { Thread } from "@/features/workspace/types/workspace";
import type { Issue, WorkflowRun } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import listStyles from "@styles/app/routes/issues/list.module.css";

/** 오늘 바뀐 것은 시각만, 그 전은 날짜만 보여 줍니다. 전체 시각은 title 에 둡니다. */
function shortTimeText(time: string): string {
  const isToday: boolean = new Date(time).toDateString() === new Date().toDateString();
  return isToday ? clockText(time) : dayText(time);
}

function IssueRow({ card, onClose }: { card: IssueCard; onClose: (issue: Issue) => void }): JSX.Element {
  const issue: Issue = card.issue;
  return (
    <tr className={listStyles.row}>
      <td className={listStyles.number}>#{issue.number}</td>
      <td className={styles.wrap}>
        <Link className={listStyles.title} to={issuePath(issue.number, "overview")}>{issue.title}</Link>
      </td>
      <td><StatusBadge tone={toneOfStage(card.state)} label={STAGE_TEXT[card.state.stage]} /></td>
      <td className={`${styles.wrap} ${listStyles.sentence}`}>{stageSentence(card.state)}</td>
      <td className={listStyles.number}>
        {card.pullRequest === null
          ? <span aria-label="PR 없음">—</span>
          : <a href={card.pullRequest.html_url} aria-label={`PR #${card.pullRequest.number} GitHub 에서 보기`}>#{card.pullRequest.number}</a>}
      </td>
      <td>
        <time dateTime={issue.updated_at} title={`${dayText(issue.updated_at)} ${clockText(issue.updated_at)}`}>
          {shortTimeText(issue.updated_at)}
        </time>
      </td>
      <td>
        <div className={`${styles.actions} ${listStyles.actions}`}>
          <Link className="button" to={issuePath(issue.number, "edit")}>고치기</Link>
          {card.state.stage === Stage.CLOSED
            ? null
            : <button type="button" data-variant="danger" onClick={(): void => onClose(issue)}>닫기</button>}
        </div>
      </td>
    </tr>
  );
}

/** 아직 이슈로 만들지 않은 초안 대화입니다. 번호 대신 「초안」이라 적고, 누르면 그 대화를 이어 갑니다. */
function DraftRow({ draft }: { draft: DraftSummary }): JSX.Element {
  return (
    <tr className={listStyles.row}>
      <td className={listStyles.number}>초안</td>
      <td className={styles.wrap}>
        <Link className={listStyles.title} to={draftThreadPath(draft.id)}>{draft.label}</Link>
      </td>
      <td><StatusBadge tone={DRAFT_STATE_TONE[draft.state]} label={DRAFT_STATE_TEXT[draft.state]} /></td>
      <td className={`${styles.wrap} ${listStyles.sentence}`}>
        Claude 와 다듬는 중이에요 · {draft.checklist === 0 ? "완료 기준 아직 없음" : `완료 기준 ${draft.checklist}개`}
      </td>
      <td className={listStyles.number}><span aria-label="PR 없음">—</span></td>
      <td>
        <time dateTime={draft.lastAt} title={`${dayText(draft.lastAt)} ${clockText(draft.lastAt)}`}>{shortTimeText(draft.lastAt)}</time>
      </td>
      <td>
        <div className={`${styles.actions} ${listStyles.actions}`}>
          <Link className="button" to={draftThreadPath(draft.id)}>이어 하기</Link>
        </div>
      </td>
    </tr>
  );
}

export function IssueListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const changeIssue: ChangeIssue = useChangeIssue();
  const close: UseMutationResult<Issue, Error, number> = changeIssue.close;
  // 닫기를 누른 이슈. 확인 창이 열려 있는 동안만 값이 있다
  const [closingIssue, setClosingIssue] = useState<Issue | null>(null);
  // 초안 대화를 못 읽어도 이슈 목록은 그대로 보인다
  const threads: readonly Thread[] = useGetThreads(ISSUE_DRAFT_WORKSPACE).data ?? [];
  const runs: readonly WorkflowRun[] = useGetWorkspaceRuns().data ?? [];
  const drafts: DraftSummary[] = summarizeDrafts(threads, runs, Date.now())
    .filter((draft: DraftSummary) => draft.state !== DraftState.FILED);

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
  return (
    <>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {close.isError ? <QueryErrorNotice error={close.error} /> : null}
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="이슈와 초안 대화 목록">
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">단계</th>
              <th scope="col">지금 하는 일</th>
              <th scope="col">PR</th>
              <th scope="col">마지막 변경</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((draft: DraftSummary) => <DraftRow key={draft.id} draft={draft} />)}
            {cards.map((card: IssueCard) => <IssueRow key={card.issue.number} card={card} onClose={setClosingIssue} />)}
          </tbody>
        </table>
        {cards.length === 0 && drafts.length === 0
          ? (
            <div className={`${styles.empty} ${listStyles.empty}`}>
              <p>아직 claude 라벨이 붙은 이슈가 없어요.</p>
              <p><Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>에서 하고 싶은 일을 적으면 Claude 가 이슈 초안을 써 줘요.</p>
            </div>
          )
          : null}
      </div>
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
