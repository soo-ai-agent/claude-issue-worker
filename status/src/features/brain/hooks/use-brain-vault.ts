import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetVault } from "@/features/brain/hooks/use-get-vault";
import { type NoteSelection, useNoteSelection } from "@/features/brain/hooks/use-note-selection";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { BrainVault } from "@/features/brain/types/brain-vault";
import { parseNote } from "@/features/brain/utils/note";
import { backlinksOf, ghostCountOf, notePathsOf } from "@/features/brain/utils/note-list";
import { buildGraph, createResolver } from "@/features/brain/utils/vault";

/** 주소가 고른 노트입니다. 그래프를 보고 있으면 graph, 목록에 없는 경로면 missing 이에요. */
export type OpenNote =
  | { readonly kind: "graph" }
  | { readonly kind: "missing" }
  | { readonly kind: "note"; readonly path: string; readonly note: BrainNote | null; readonly backlinks: readonly BrainNote[] };

export type BrainVaultView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly vault: BrainVault;
    readonly graph: BrainGraph;
    readonly ghostCount: number;
    readonly notePaths: readonly string[];
    readonly resolve: (name: string) => string | null;
    readonly selection: NoteSelection;
    readonly openNote: OpenNote;
  };

const NO_FILES: BrainVault["files"] = [];

export function useBrainVault(): BrainVaultView {
  const vaultQuery: UseQueryResult<BrainVault, Error> = useGetVault();
  const selection: NoteSelection = useNoteSelection();
  // 노트를 읽어 그래프를 만드는 일은 노트 수만큼 무겁다. 노트를 고르거나 다시 그릴 때마다 되풀이하지 않게 받은 값이 바뀔 때만 한다.
  // 그래프는 그래프 화면의 배치 계산(useBrainGraph)이 의존성으로 쓴다
  const notes: BrainNote[] = useMemo((): BrainNote[] => (vaultQuery.data?.files ?? NO_FILES).map(parseNote), [vaultQuery.data]);
  const graph: BrainGraph = useMemo((): BrainGraph => buildGraph(notes), [notes]);
  const resolve: (name: string) => string | null = useMemo((): ((name: string) => string | null) => createResolver(notes), [notes]);

  if (vaultQuery.isPending) {
    return { status: "pending" };
  }
  if (vaultQuery.isLoadingError) {
    return { status: "error", error: vaultQuery.error };
  }
  const notePaths: string[] = notePathsOf(vaultQuery.data.entries);
  return {
    status: "success",
    vault: vaultQuery.data,
    graph: graph,
    ghostCount: ghostCountOf(graph),
    notePaths: notePaths,
    resolve: resolve,
    selection: selection,
    openNote: openNoteOf(selection.selectedPath, notePaths, notes, graph),
  };
}

function openNoteOf(selectedPath: string | null, notePaths: readonly string[], notes: readonly BrainNote[], graph: BrainGraph): OpenNote {
  if (selectedPath === null) {
    return { kind: "graph" };
  }
  // 주소에 아무 경로나 넣어 brain/ 밖의 파일을 읽지 않게 목록에 있는 노트만 연다
  if (!notePaths.includes(selectedPath)) {
    return { kind: "missing" };
  }
  const note: BrainNote | null = notes.find((item: BrainNote): boolean => item.path === selectedPath) ?? null;
  return { kind: "note", path: selectedPath, note: note, backlinks: backlinksOf(graph, notes, selectedPath) };
}
