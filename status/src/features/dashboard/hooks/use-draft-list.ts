import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { DraftFilter, DraftState, type DraftSummary, filterDrafts, makeDraftSummaries } from "@/features/dashboard/utils/draft-threads";
import { deleteThread, threadsOptions } from "@/lib/github/workspace";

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
  return Object.values(DraftFilter).map((filter): DraftFilterCount => ({ filter: filter, count: filterDrafts(drafts, filter).length }));
}

function getDraftIds(drafts: readonly DraftSummary[]): string[] {
  return drafts.map((summary) => summary.id);
}

function removeId(ids: ReadonlySet<string>, removedId: string): ReadonlySet<string> {
  return new Set([...ids].filter((id) => id !== removedId));
}

export function useDraftList(): DraftListView {
  const queryClient = useQueryClient();
  const threadsQuery = useGetDraftThreads();
  const runsQuery = useGetWorkspaceRuns();
  const [filter, setFilter] = useState<DraftFilter>(DraftFilter.OPEN);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  // 한 브랜치에 동시에 커밋하면 GitHub 이 409 로 막아 하나씩 지운다
  async function deleteOneByOne(ids: readonly string[]) {
    for (const id of ids) {
      await deleteThread(ISSUE_DRAFT_WORKSPACE, id);
      setSelectedIds((previous) => removeId(previous, id));
    }
  }

  const removal = useMutation({
    mutationFn: deleteOneByOne,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: threadsOptions(ISSUE_DRAFT_WORKSPACE).queryKey });
    },
  });

  function changeFilter(next: DraftFilter) {
    setFilter(next);
    setSelectedIds(new Set());
  }

  function toggle(id: string) {
    setSelectedIds(selectedIds.has(id) ? removeId(selectedIds, id) : new Set([...selectedIds, id]));
  }

  if (threadsQuery.isPending) {
    return { status: "pending" };
  }
  if (threadsQuery.isLoadingError) {
    return { status: "error", error: threadsQuery.error };
  }

  const allDrafts = makeDraftSummaries(threadsQuery.data, runsQuery.data ?? [], Date.now());
  const shownDrafts = filterDrafts(allDrafts, filter);
  // 답하는 중인 대화는 지워도 실행이 끝날 때 기록을 다시 써서 되살아난다
  const removableDrafts = shownDrafts.filter((summary) => summary.state !== DraftState.ANSWERING);
  const pickedDrafts = removableDrafts.filter((summary) => selectedIds.has(summary.id));
  const isAllPicked = removableDrafts.length > 0 && pickedDrafts.length === removableDrafts.length;

  const toggleAll: () => void = () => {
    setSelectedIds(new Set(isAllPicked ? [] : getDraftIds(removableDrafts)));
  };
  const removePicked: (onRemoved: () => void) => void = (onRemoved: () => void) => {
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
