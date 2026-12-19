import { type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { deleteThread, workspaceQueryKeys } from "@/api/workspace";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUE_DRAFT_WORKSPACE, NEW_ISSUE_PATH, issuePath } from "@/config/dashboard";
import {
  DRAFT_STATE_TEXT, DraftState, type DraftSummary, summarizeDrafts,
} from "@/features/dashboard/utils/draft-threads";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import type { Thread } from "@/features/workspace/types/workspace";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import listStyles from "@styles/app/routes/issues/list.module.css";
import own from "@styles/app/routes/issues/drafts.module.css";

enum DraftFilter {
  OPEN = "open",
  FILED = "filed",
  ALL = "all",
}

const FILTERS: readonly { readonly value: DraftFilter; readonly label: string }[] = [
  { value: DraftFilter.OPEN, label: "다듬는 중" },
  { value: DraftFilter.FILED, label: "이슈로 만듦" },
  { value: DraftFilter.ALL, label: "전체" },
];

const TONE: Record<DraftState, StatusTone> = {
  [DraftState.ANSWERING]: StatusTone.RUNNING,
  [DraftState.STOPPED]: StatusTone.FAILED,
  [DraftState.ASKING]: StatusTone.WAITING,
  [DraftState.READY]: StatusTone.RUNNING,
  [DraftState.FILED]: StatusTone.DONE,
};

function matches(summary: DraftSummary, filter: DraftFilter): boolean {
  if (filter === DraftFilter.ALL) {
    return true;
  }
  return (summary.state === DraftState.FILED) === (filter === DraftFilter.FILED);
}

function threadPath(id: string): string {
  return `${NEW_ISSUE_PATH}?thread=${id}`;
}

function timeText(time: string): string {
  return new Date(time).toDateString() === new Date().toDateString() ? clockText(time) : dayText(time);
}

/** 이슈 초안 대화를 모아 보고, 이어 하거나 골라서 지웁니다. */
export function DraftsRoute(): JSX.Element {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetThreads(ISSUE_DRAFT_WORKSPACE);
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<DraftFilter>(DraftFilter.OPEN);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  // 한 브랜치에 커밋하므로 동시에 지우면 서로 409 로 막힌다. 하나씩 지우고, 지운 것만 고른 목록에서 뺀다.
  // 중간에 실패하면 남은 것은 골라 둔 채라 확인 창에서 그대로 다시 지울 수 있다
  const remove: UseMutationResult<void, Error, readonly string[]> = useMutation({
    mutationFn: async (ids: readonly string[]): Promise<void> => {
      for (const id of ids) {
        await deleteThread(ISSUE_DRAFT_WORKSPACE, id);
        setSelected((previous: ReadonlySet<string>) => new Set([...previous].filter((kept: string) => kept !== id)));
      }
    },
    onSettled: (): void => {
      void queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.threads(ISSUE_DRAFT_WORKSPACE) });
    },
    onSuccess: (): void => setIsConfirming(false),
  });

  if (threadsQuery.isPending) {
    return <QueryLoading />;
  }
  if (threadsQuery.isLoadingError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }

  const all: DraftSummary[] = summarizeDrafts(threadsQuery.data, runsQuery.data ?? [], Date.now());
  const shown: DraftSummary[] = all.filter((summary: DraftSummary) => matches(summary, filter));
  // 답하는 중인 대화는 실행이 끝날 때 기록을 다시 써서 되살아나므로 고르지 않는다
  const removable: DraftSummary[] = shown.filter((summary: DraftSummary) => summary.state !== DraftState.ANSWERING);
  // 보이는 줄만 지운다. 다시 읽는 사이 상태가 바뀌어 보기에서 빠진 줄은 골라 두었어도 지우지 않는다
  const picked: DraftSummary[] = removable.filter((summary: DraftSummary) => selected.has(summary.id));
  const isAllPicked: boolean = removable.length > 0 && removable.every((summary: DraftSummary) => selected.has(summary.id));

  function toggle(id: string): void {
    const next: Set<string> = new Set(selected);
    if (!next.delete(id)) {
      next.add(id);
    }
    setSelected(next);
  }

  function toggleAll(): void {
    setSelected(isAllPicked ? new Set() : new Set(removable.map((summary: DraftSummary) => summary.id)));
  }

  return (
    <>
      <RefetchFailure isRefetchError={threadsQuery.isRefetchError} />
      <div className={own.toolbar}>
        <div className={own.filters} role="group" aria-label="보기">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={(): void => {
                setFilter(option.value);
                setSelected(new Set());
              }}
            >
              {option.label} <span className={own.count}>{all.filter((summary: DraftSummary) => matches(summary, option.value)).length}</span>
            </button>
          ))}
        </div>
        <div className={own.bulk}>
          {picked.length === 0
            ? <span className={own.hint}>지울 대화를 고르면 한꺼번에 정리할 수 있어요.</span>
            : <span className={own.hint}>{picked.length}개 골랐어요</span>}
          <button type="button" data-variant="danger" disabled={picked.length === 0} onClick={(): void => setIsConfirming(true)}>
            고른 대화 지우기
          </button>
          <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 대화</Link>
        </div>
      </div>
      {remove.isError && !isConfirming ? <QueryErrorNotice error={remove.error} /> : null}
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={own.check}>
                <input type="checkbox" aria-label="보이는 대화 모두 고르기" checked={isAllPicked} disabled={removable.length === 0} onChange={toggleAll} />
              </th>
              <th scope="col">제목</th>
              <th scope="col">상태</th>
              <th scope="col">완료 기준</th>
              <th scope="col">주고받음</th>
              <th scope="col">마지막</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((summary: DraftSummary) => (
              <tr key={summary.id} className={listStyles.row}>
                <td className={own.check}>
                  <input
                    type="checkbox"
                    aria-label={`${summary.label} 고르기`}
                    checked={selected.has(summary.id)}
                    disabled={summary.state === DraftState.ANSWERING}
                    title={summary.state === DraftState.ANSWERING ? "Claude 가 답하는 중이라 지금은 지울 수 없어요" : undefined}
                    onChange={(): void => toggle(summary.id)}
                  />
                </td>
                <td className={styles.wrap}>
                  <Link className={listStyles.title} to={threadPath(summary.id)}>{summary.label}</Link>
                </td>
                <td><StatusBadge tone={TONE[summary.state]} label={DRAFT_STATE_TEXT[summary.state]} /></td>
                <td>{summary.checklist === 0 ? "—" : `${summary.checklist}개`}</td>
                <td>{summary.turns}번</td>
                <td><time dateTime={summary.lastAt}>{timeText(summary.lastAt)}</time></td>
                <td>
                  <div className={`${styles.actions} ${listStyles.actions}`}>
                    {summary.issue === null ? null : <Link className="button" to={issuePath(summary.issue, "overview")}>#{summary.issue} 보기</Link>}
                    <Link className="button" to={threadPath(summary.id)}>이어 하기</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0
          ? <p className={styles.empty}>{all.length === 0 ? "아직 초안 대화가 없어요. 새 이슈에서 Claude 와 대화를 시작해 보세요." : "이 보기에 맞는 대화가 없어요."}</p>
          : null}
      </div>
      {isConfirming
        ? (
          <ConfirmDialog
            title={`대화 ${picked.length}개를 지울까요?`}
            confirmLabel="지우기"
            isPending={remove.isPending}
            onConfirm={(): void => remove.mutate(picked.map((summary: DraftSummary) => summary.id))}
            onClose={(): void => {
              setIsConfirming(false);
              remove.reset();
            }}
          >
            <ul className={own.pickedList}>
              {picked.map((summary: DraftSummary) => <li key={summary.id}>{summary.label}</li>)}
            </ul>
            <p>대화 기록만 지워요. 이 대화로 만든 이슈는 그대로 남아요.</p>
            {remove.isError ? <QueryErrorNotice error={remove.error} /> : null}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}
