import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import { useGetVault } from "@/features/brain/hooks/use-get-vault";
import { type NoteSelection, useNoteSelection } from "@/features/brain/hooks/use-note-selection";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { BrainVault } from "@/features/brain/types/brain-vault";
import { parseNote } from "@/features/brain/utils/note";
import { getBacklinkNotes, countGhosts, getNotePaths } from "@/features/brain/utils/note-list";
import { buildGraph, makeNotePathFinder } from "@/features/brain/utils/vault";

export type OpenNote =
  | { readonly kind: "graph" }
  | { readonly kind: "missing" }
  | { readonly kind: "note"; readonly path: string; readonly note: BrainNote | null; readonly backlinks: readonly BrainNote[] };

export interface BrainVaultData {
  readonly status: "success";
  readonly vault: BrainVault;
  readonly graph: BrainGraph;
  readonly ghostCount: number;
  readonly notePaths: readonly string[];
  readonly findNotePath: (name: string) => string | null;
  readonly selection: NoteSelection;
  readonly openNote: OpenNote;
}

export type BrainVaultView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | BrainVaultData;

const NO_FILES: BrainVault["files"] = [];

export function useBrainVault(): BrainVaultView {
  const vaultQuery: UseQueryResult<BrainVault, Error> = useGetVault();
  const selection: NoteSelection = useNoteSelection();
  const notes: BrainNote[] = useMemo((): BrainNote[] => (vaultQuery.data?.files ?? NO_FILES).map(parseNote), [vaultQuery.data]);
  const graph: BrainGraph = useMemo((): BrainGraph => buildGraph(notes), [notes]);
  const findNotePath: (name: string) => string | null = useMemo((): ((name: string) => string | null) => makeNotePathFinder(notes), [notes]);

  if (vaultQuery.isPending) {
    return { status: "pending" };
  }
  if (vaultQuery.isLoadingError) {
    return { status: "error", error: vaultQuery.error };
  }
  const notePaths: string[] = getNotePaths(vaultQuery.data.entries);
  return {
    status: "success",
    vault: vaultQuery.data,
    graph: graph,
    ghostCount: countGhosts(graph),
    notePaths: notePaths,
    findNotePath: findNotePath,
    selection: selection,
    openNote: getOpenNote(selection.selectedPath, notePaths, notes, graph),
  };
}

function getOpenNote(selectedPath: string | null, notePaths: readonly string[], notes: readonly BrainNote[], graph: BrainGraph): OpenNote {
  if (selectedPath === null) {
    return { kind: "graph" };
  }
  // 주소에 아무 경로나 적어 brain/ 밖의 파일을 읽지 못하게 막는다
  if (!notePaths.includes(selectedPath)) {
    return { kind: "missing" };
  }
  const note: BrainNote | null = notes.find((item: BrainNote): boolean => item.path === selectedPath) ?? null;
  return { kind: "note", path: selectedPath, note: note, backlinks: getBacklinkNotes(graph, notes, selectedPath) };
}
