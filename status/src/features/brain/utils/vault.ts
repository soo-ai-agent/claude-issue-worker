import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { GraphNode } from "@/features/brain/types/graph-node";
import type { GraphEdge } from "@/types/graph-edge";

const GHOST_PREFIX: string = "ghost:";

// Obsidian 처럼 대소문자를 가리지 않고, 이름이 겹치면 경로가 짧은 노트를 고른다
export function makeNotePathFinder(notes: readonly BrainNote[]): (name: string) => string | null {
  const byName: Map<string, string> = new Map();
  for (const note of [...notes].sort((left: BrainNote, right: BrainNote): number => left.path.length - right.path.length)) {
    const key: string = note.name.toLowerCase();
    if (!byName.has(key)) {
      byName.set(key, note.path);
    }
  }
  return (name: string): string | null => byName.get(name.toLowerCase()) ?? null;
}

function countLinks(edges: readonly GraphEdge[]): Map<string, number> {
  const linkCounts: Map<string, number> = new Map();
  for (const edge of edges) {
    linkCounts.set(edge.source, (linkCounts.get(edge.source) ?? 0) + 1);
    linkCounts.set(edge.target, (linkCounts.get(edge.target) ?? 0) + 1);
  }
  return linkCounts;
}

export function buildGraph(notes: readonly BrainNote[]): BrainGraph {
  const findNotePath: (name: string) => string | null = makeNotePathFinder(notes);
  const ghostNames: Map<string, string> = new Map();
  const edgeByPair: Map<string, GraphEdge> = new Map();
  const backlinks: Map<string, string[]> = new Map();
  for (const note of notes) {
    for (const linkedName of note.linkedNames) {
      const path: string | null = findNotePath(linkedName);
      if (path === note.path) {
        continue;
      }
      const target: string = path ?? `${GHOST_PREFIX}${linkedName.toLowerCase()}`;
      if (path === null) {
        ghostNames.set(target, ghostNames.get(target) ?? linkedName);
      } else {
        backlinks.set(path, [...new Set([...(backlinks.get(path) ?? []), note.path])]);
      }
      const pair: string = [note.path, target].sort().join("\n");
      if (!edgeByPair.has(pair)) {
        edgeByPair.set(pair, { source: note.path, target: target });
      }
    }
  }

  const edges: GraphEdge[] = [...edgeByPair.values()];
  const linkCounts: Map<string, number> = countLinks(edges);
  const noteNodes: GraphNode[] = notes.map((note: BrainNote): GraphNode => ({
    id: note.path, name: note.name, folder: note.folder, linkCount: linkCounts.get(note.path) ?? 0, isGhost: false,
  }));
  const ghostNodes: GraphNode[] = [...ghostNames].map(([id, name]: [string, string]): GraphNode => ({
    id: id, name: name, folder: "", linkCount: linkCounts.get(id) ?? 0, isGhost: true,
  }));
  return { nodes: [...noteNodes, ...ghostNodes], edges: edges, backlinks: backlinks };
}
