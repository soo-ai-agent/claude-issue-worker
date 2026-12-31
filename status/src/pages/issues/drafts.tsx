import type { Thread } from "@/types/thread";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { NEW_ISSUE_PATH } from "@/config/paths";
import styles from "@/features/dashboard/components/drafts/draft-list.module.css";
import { DraftTable } from "@/features/dashboard/components/drafts/draft-table";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { DraftFilter, type DraftSummary, canRemoveDraft, filterDrafts, makeDraftSummaries } from "@/features/dashboard/utils/draft-threads";
import { deleteThread, threadsOptions } from "@/lib/github/workspace";
import { useGetWorkspaceRuns } from "@/hooks/use-get-workspace-runs";

const FILTER_TEXT: Record<DraftFilter, string> = {
  [DraftFilter.OPEN]: "아직 안 맡김",
  [DraftFilter.HAS_ISSUE]: "이슈로 만듦",
  [DraftFilter.ALL]: "전체",
};

const EMPTY_FILTER_TEXT: Record<DraftFilter, string> = {
  [DraftFilter.OPEN]: "아직 안 맡긴 대화가 없어요.",
  [DraftFilter.HAS_ISSUE]: "아직 이슈로 만든 대화가 없어요.",
  [DraftFilter.ALL]: "대화가 없어요.",
};

export function DraftsRoute(): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const threadsQuery: UseQueryResult<Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useGetWorkspaceRuns();
  const [filter, setFilter] = useState<DraftFilter>(DraftFilter.OPEN);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  const removal: UseMutationResult<void, Error, readonly string[]> = useMutation({
    mutationFn: deleteOneByOne,
    onSettled: (): void => {
      void queryClient.invalidateQueries({
        queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey,
      });
    },
  });

  // 한 브랜치에 동시에 커밋하면 GitHub 이 409 로 막아 하나씩 지운다
  async function deleteOneByOne(ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      await deleteThread(ISSUE_DRAFT_WORKSPACE, id);
      setPickedIds((previous: readonly string[]): string[] => previous.filter((pickedId: string): boolean => pickedId !== id));
    }
  }

  if (threadsQuery.isPending) {
    return <QueryLoading />;
  }
  if (threadsQuery.isLoadingError) {
    return <QueryErrorNotice error={threadsQuery.error} />;
  }

  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data, runsQuery.data ?? [], threadsQuery.dataUpdatedAt);
  const shownDrafts: DraftSummary[] = filterDrafts(allDrafts, filter);
  const pickedDrafts: DraftSummary[] = shownDrafts.filter((draft: DraftSummary): boolean => pickedIds.includes(draft.id) && canRemoveDraft(draft));

  function changeFilter(next: DraftFilter): void {
    setFilter(next);
    setPickedIds([]);
  }

  function closeConfirm(): void {
    setIsConfirming(false);
    removal.reset();
  }

  function removePicked(): void {
    const ids: string[] = pickedDrafts.map((draft: DraftSummary): string => draft.id);
    removal.mutate(ids, { onSuccess: (): void => setIsConfirming(false) });
  }

  return (
    <>
      <RefetchFailure isRefetchError={threadsQuery.isRefetchError} />
      <div className={styles.toolbar}>
        <div className={styles.filters} role="group" aria-label="대화 상태로 거르기">
          {Object.values(DraftFilter).map(
            (option: DraftFilter): JSX.Element => (
              <Button key={option} aria-pressed={filter === option} onClick={(): void => changeFilter(option)}>
                {FILTER_TEXT[option]} <span className={styles.count}>{filterDrafts(allDrafts, option).length}</span>
              </Button>
            ),
          )}
        </div>
        <div className={styles.bulk}>
          {pickedDrafts.length > 0 ? <span className={styles.hint}>{pickedDrafts.length}개 골랐어요</span> : <></>}
          <Button data-variant="danger" disabled={pickedDrafts.length === 0} onClick={(): void => setIsConfirming(true)}>
            고른 대화 지우기
          </Button>
        </div>
      </div>
      {removal.error !== null && !isConfirming ? <QueryErrorNotice error={removal.error} /> : <></>}
      <DraftTable drafts={shownDrafts} pickedIds={pickedIds} onPick={setPickedIds} emptyMessage={allDrafts.length === 0 ? <NoDrafts /> : <p>{EMPTY_FILTER_TEXT[filter]}</p>} />
      {isConfirming ? <RemoveDraftsDialog drafts={pickedDrafts} isPending={removal.isPending} error={removal.error} onConfirm={removePicked} onClose={closeConfirm} /> : <></>}
    </>
  );
}

function NoDrafts(): JSX.Element {
  return (
    <>
      <p>아직 초안 대화가 없어요.</p>
      <p>
        <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
      </p>
    </>
  );
}

interface RemoveDraftsDialogProps {
  drafts: DraftSummary[];
  isPending: boolean;
  error: Error | null;
  onConfirm: () => void;
  onClose: () => void;
}

function RemoveDraftsDialog(props: RemoveDraftsDialogProps): JSX.Element {
  return (
    <ConfirmDialog title={`대화 ${props.drafts.length}개를 지울까요?`} confirmLabel="지우기" isPending={props.isPending} onConfirm={props.onConfirm} onClose={props.onClose}>
      <ul className={styles.pickedList}>
        {props.drafts.map(
          (draft: DraftSummary): JSX.Element => (
            <li key={draft.id}>{draft.label}</li>
          ),
        )}
      </ul>
      <p>대화 기록만 지워요. 이 대화로 만든 이슈는 그대로 남아요.</p>
      {props.error !== null ? <QueryErrorNotice error={props.error} /> : <></>}
    </ConfirmDialog>
  );
}
