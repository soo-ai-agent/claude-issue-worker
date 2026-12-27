import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import { getNoteName } from "@/features/brain/utils/note";

export function getNotePaths(entries: readonly BrainEntry[]): string[] {
  return entries.filter((entry) => entry.type === "blob").map((entry) => entry.path);
}

export function findNotes(notePaths: readonly string[], keyword: string): string[] {
  return notePaths.filter((path) => getNoteName(path).toLowerCase().includes(keyword));
}

export function countGhosts(graph: BrainGraph): number {
  return graph.nodes.filter((node) => node.isGhost).length;
}

export function getBacklinkNotes(graph: BrainGraph, notes: readonly BrainNote[], path: string): BrainNote[] {
  return (graph.backlinks.get(path) ?? []).flatMap(
    (source) => notes.filter((note) => note.path === source),
  );
}
