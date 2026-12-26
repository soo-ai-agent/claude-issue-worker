import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { noteNameOf } from "@/features/brain/utils/note";

/** 보관함 항목 가운데 노트(파일)의 경로입니다. */
export function notePathsOf(entries: readonly BrainEntry[]): string[] {
  return entries.filter((entry: BrainEntry): boolean => entry.type === "blob").map((entry: BrainEntry): string => entry.path);
}

/** 이름에 찾는 낱말이 든 노트의 경로입니다. 대소문자를 가리지 않아요. keyword 는 소문자로 받습니다. */
export function findNotes(notePaths: readonly string[], keyword: string): string[] {
  return notePaths.filter((path: string): boolean => noteNameOf(path).toLowerCase().includes(keyword));
}

/** 링크는 있지만 아직 없는 노트(유령)의 수입니다. */
export function ghostCountOf(graph: BrainGraph): number {
  return graph.nodes.filter((node: GraphNode): boolean => node.isGhost).length;
}

/** 이 노트를 링크한 노트들입니다. 읽지 않은 노트는 빠져요. */
export function backlinksOf(graph: BrainGraph, notes: readonly BrainNote[], path: string): BrainNote[] {
  return (graph.backlinks.get(path) ?? []).flatMap(
    (source: string): BrainNote[] => notes.filter((note: BrainNote): boolean => note.path === source),
  );
}
