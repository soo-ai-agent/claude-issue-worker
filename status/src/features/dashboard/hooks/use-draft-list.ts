import { type QueryClient, type UseMutationResult, type UseQueryResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { DraftFilter, DraftState, type DraftSummary, filterDrafts, summarizeDrafts } from "@/features/dashboard/utils/draft-threads";
import { deleteThread, threadsOptions } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

/** 보기 하나와 그 보기에 드는 대화 수입니다. */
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
    // 지금 보기에 드는 대화
    readonly shown: readonly DraftSummary[];
    // 초안 대화가 하나도 없다
    readonly hasNoDrafts: boolean;
    readonly selectedIds: ReadonlySet<string>;
    readonly toggle: (id: string) => void;
    readonly isAllPicked: boolean;
    // 지금 보기에 고를 수 있는 대화가 있다
    readonly canPickAll: boolean;
    readonly toggleAll: () => void;
    // 고른 대화 가운데 지울 것
    readonly picked: readonly DraftSummary[];
    readonly isRemoving: boolean;
    readonly removeError: Error | null;
    // 고른 대화를 지운다. 모두 지우면 onRemoved 를 부른다
    readonly removePicked: (onRemoved: () => void) => void;
    // 지우기에 실패한 문장을 지운다
    readonly clearRemoveError: () => void;
  };

/** 초안 대화 목록이 그릴 값입니다. 거르고, 고르고, 고른 대화를 지웁니다. */
export function useDraftList(): DraftListView {
  const queryClient: QueryClient = useQueryClient();
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const [filter, setFilter] = useState<DraftFilter>(DraftFilter.OPEN);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  function unselect(id: string): void {
    setSelectedIds((previous: ReadonlySet<string>): ReadonlySet<string> => new Set([...previous].filter((kept: string): boolean => kept !== id)));
  }

  // 한 브랜치에 커밋하므로 동시에 지우면 서로 409 로 막힌다. 하나씩 지우고, 지운 것만 고른 목록에서 뺀다.
  // 중간에 실패하면 남은 것은 골라 둔 채라 확인 창에서 그대로 다시 지울 수 있다
  async function deleteOneByOne(ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      await deleteThread(ISSUE_DRAFT_WORKSPACE, id);
      unselect(id);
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
    const next: Set<string> = new Set(selectedIds);
    if (!next.delete(id)) {
      next.add(id);
    }
    setSelectedIds(next);
  }

  if (threadsQuery.isPending) {
    return { status: "pending" };
  }
  if (threadsQuery.isLoadingError) {
    return { status: "error", error: threadsQuery.error };
  }

  const all: DraftSummary[] = summarizeDrafts(threadsQuery.data, runsQuery.data ?? [], Date.now());
  const shown: DraftSummary[] = filterDrafts(all, filter);
  // 답하는 중인 대화는 실행이 끝날 때 기록을 다시 써서 되살아나므로 고르지 않는다
  const removable: DraftSummary[] = shown.filter((summary: DraftSummary): boolean => summary.state !== DraftState.ANSWERING);
  // 보이는 줄만 지운다. 다시 읽는 사이 상태가 바뀌어 보기에서 빠진 줄은 골라 두었어도 지우지 않는다
  const picked: DraftSummary[] = removable.filter((summary: DraftSummary): boolean => selectedIds.has(summary.id));
  const isAllPicked: boolean = removable.length > 0 && picked.length === removable.length;

  // 이른 return 아래에서 만든 값을 쓰므로 화살표 함수다
  const toggleAll: () => void = (): void => {
    setSelectedIds(isAllPicked ? new Set() : new Set(removable.map((summary: DraftSummary): string => summary.id)));
  };
  const removePicked: (onRemoved: () => void) => void = (onRemoved: () => void): void => {
    removal.mutate(picked.map((summary: DraftSummary): string => summary.id), { onSuccess: onRemoved });
  };

  return {
    status: "success",
    isRefetchError: threadsQuery.isRefetchError,
    filter: filter,
    filterCounts: Object.values(DraftFilter).map((option: DraftFilter): DraftFilterCount => ({ filter: option, count: filterDrafts(all, option).length })),
    changeFilter: changeFilter,
    shown: shown,
    hasNoDrafts: all.length === 0,
    selectedIds: selectedIds,
    toggle: toggle,
    isAllPicked: isAllPicked,
    canPickAll: removable.length > 0,
    toggleAll: toggleAll,
    picked: picked,
    isRemoving: removal.isPending,
    removeError: removal.error,
    removePicked: removePicked,
    clearRemoveError: removal.reset,
  };
}
