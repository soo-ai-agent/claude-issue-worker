import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { getNoteName } from "@/features/brain/utils/note";

export function getNotePaths(entries: readonly BrainEntry[]): string[] {
  return entries.filter((entry: BrainEntry): boolean => entry.type === "blob").map((entry: BrainEntry): string => entry.path);
}

export function findNotes(notePaths: readonly string[], keyword: string): string[] {
  return notePaths.filter((path: string): boolean => getNoteName(path).toLowerCase().includes(keyword));
}

export function countGhosts(graph: BrainGraph): number {
  return graph.nodes.filter((node: GraphNode): boolean => node.isGhost).length;
}

export function getBacklinkNotes(graph: BrainGraph, notes: readonly BrainNote[], path: string): BrainNote[] {
  return (graph.backlinks.get(path) ?? []).flatMap(
    (source: string): BrainNote[] => notes.filter((note: BrainNote): boolean => note.path === source),
  );
}
