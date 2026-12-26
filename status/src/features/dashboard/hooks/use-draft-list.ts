import { type QueryClient, type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { DraftFilter, DraftState, type DraftSummary, filterDrafts, makeDraftSummaries } from "@/features/dashboard/utils/draft-threads";
import { deleteThread, threadsOptions } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

export interface DraftFilterCount {
  readonly filter: DraftFilter;
  readonly count: number;
}

export type DraftListView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly filter: DraftFilter;
    readonly filterCounts: readonly DraftFilterCount[];
    readonly changeFilter: (filter: DraftFilter) => void;
    readonly shownDrafts: readonly DraftSummary[];
    readonly hasNoDrafts: boolean;
    readonly selectedIds: ReadonlySet<string>;
    readonly toggle: (id: string) => void;
    readonly isAllPicked: boolean;
    readonly canPickAll: boolean;
    readonly toggleAll: () => void;
    readonly pickedDrafts: readonly DraftSummary[];
    readonly isRemoving: boolean;
    readonly removeError: Error | null;
    readonly removePicked: (onRemoved: () => void) => void;
    readonly clearRemoveError: () => void;
  };

function countDraftsByFilter(drafts: readonly DraftSummary[]): DraftFilterCount[] {
  return Object.values(DraftFilter).map((filter: DraftFilter): DraftFilterCount => ({ filter: filter, count: filterDrafts(drafts, filter).length }));
}

function getDraftIds(drafts: readonly DraftSummary[]): string[] {
  return drafts.map((summary: DraftSummary): string => summary.id);
}

function removeId(ids: ReadonlySet<string>, removedId: string): ReadonlySet<string> {
  return new Set([...ids].filter((id: string): boolean => id !== removedId));
}

export function useDraftList(): DraftListView {
  const queryClient: QueryClient = useQueryClient();
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const [filter, setFilter] = useState<DraftFilter>(DraftFilter.OPEN);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  // 한 브랜치에 동시에 커밋하면 GitHub 이 409 로 막아 하나씩 지운다
  async function deleteOneByOne(ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      await deleteThread(ISSUE_DRAFT_WORKSPACE, id);
      setSelectedIds((previous: ReadonlySet<string>): ReadonlySet<string> => removeId(previous, id));
    }
  }

  const removal: UseMutationResult<void, Error, readonly string[]> = useMutation({
    mutationFn: deleteOneByOne,
    onSettled: (): void => {
      void queryClient.invalidateQueries({ queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey });
    },
  });

  function changeFilter(next: DraftFilter): void {
    setFilter(next);
    setSelectedIds(new Set());
  }

  function toggle(id: string): void {
    setSelectedIds(selectedIds.has(id) ? removeId(selectedIds, id) : new Set([...selectedIds, id]));
  }

  if (threadsQuery.isPending) {
    return { status: "pending" };
  }
  if (threadsQuery.isLoadingError) {
    return { status: "error", error: threadsQuery.error };
  }

  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data, runsQuery.data ?? [], Date.now());
  const shownDrafts: DraftSummary[] = filterDrafts(allDrafts, filter);
  // 답하는 중인 대화는 지워도 실행이 끝날 때 기록을 다시 써서 되살아난다
  const removableDrafts: DraftSummary[] = shownDrafts.filter((summary: DraftSummary): boolean => summary.state !== DraftState.ANSWERING);
  const pickedDrafts: DraftSummary[] = removableDrafts.filter((summary: DraftSummary): boolean => selectedIds.has(summary.id));
  const isAllPicked: boolean = removableDrafts.length > 0 && pickedDrafts.length === removableDrafts.length;

  const toggleAll: () => void = (): void => {
    setSelectedIds(new Set(isAllPicked ? [] : getDraftIds(removableDrafts)));
  };
  const removePicked: (onRemoved: () => void) => void = (onRemoved: () => void): void => {
    removal.mutate(getDraftIds(pickedDrafts), { onSuccess: onRemoved });
  };

  return {
    status: "success",
    isRefetchError: threadsQuery.isRefetchError,
    filter: filter,
    filterCounts: countDraftsByFilter(allDrafts),
    changeFilter: changeFilter,
    shownDrafts: shownDrafts,
    hasNoDrafts: allDrafts.length === 0,
    selectedIds: selectedIds,
    toggle: toggle,
    isAllPicked: isAllPicked,
    canPickAll: removableDrafts.length > 0,
    toggleAll: toggleAll,
    pickedDrafts: pickedDrafts,
    isRemoving: removal.isPending,
    removeError: removal.error,
    removePicked: removePicked,
    clearRemoveError: removal.reset,
  };
}
