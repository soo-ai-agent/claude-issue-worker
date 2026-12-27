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
  | { kind: "graph" }
  | { kind: "missing" }
  | { kind: "note"; path: string; note: BrainNote | null; backlinks: BrainNote[] };

export interface BrainVaultData {
  status: "success";
  vault: BrainVault;
  graph: BrainGraph;
  ghostCount: number;
  notePaths: string[];
  findNotePath: (name: string) => string | null;
  selection: NoteSelection;
  openNote: OpenNote;
}

export type BrainVaultView =
  { status: "pending" } | { status: "error"; error: Error } | BrainVaultData;

const NO_FILES: BrainVault["files"] = [];

export function useBrainVault(): BrainVaultView {
  const vaultQuery = useGetVault();
  const selection = useNoteSelection();
  const notes = useMemo(
    () => (vaultQuery.data?.files ?? NO_FILES).map(parseNote),
    [vaultQuery.data],
  );
  const graph = useMemo(() => buildGraph(notes), [notes]);
  const findNotePath = useMemo(() => makeNotePathFinder(notes), [notes]);

  if (vaultQuery.isPending) {
    return { status: "pending" };
  }
  if (vaultQuery.isLoadingError) {
    return { status: "error", error: vaultQuery.error };
  }
  const notePaths = getNotePaths(vaultQuery.data.entries);
  return {
    status: "success",
    vault: vaultQuery.data,
    graph,
    ghostCount: countGhosts(graph),
    notePaths,
    findNotePath,
    selection,
    openNote: getOpenNote(selection.selectedPath, notePaths, notes, graph),
  };
}

function getOpenNote(
  selectedPath: string | null,
  notePaths: string[],
  notes: BrainNote[],
  graph: BrainGraph,
): OpenNote {
  if (selectedPath === null) {
    return { kind: "graph" };
  }
  // 주소에 아무 경로나 적어 brain/ 밖의 파일을 읽지 못하게 막는다
  if (!notePaths.includes(selectedPath)) {
    return { kind: "missing" };
  }
  const note = notes.find((item) => item.path === selectedPath) ?? null;
  return {
    kind: "note",
    path: selectedPath,
    note,
    backlinks: getBacklinkNotes(graph, notes, selectedPath),
  };
}
