import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { GraphNode } from "@/features/brain/types/graph-node";
import type { GraphEdge } from "@/types/graph-edge";

export const GHOST_PREFIX: string = "ghost:";

/**
 * 노트 이름으로 경로를 찾는 함수를 만듭니다. Obsidian 처럼 폴더와 대소문자를 보지 않고,
 * 이름이 겹치면 맨 위에 가까운(경로가 짧은) 노트를 고릅니다.
 */
export function createResolver(notes: readonly BrainNote[]): (name: string) => string | null {
  const byName: Map<string, string> = new Map();
  for (const note of [...notes].sort((left: BrainNote, right: BrainNote): number => left.path.length - right.path.length)) {
    const key: string = note.name.toLowerCase();
    if (!byName.has(key)) {
      byName.set(key, note.path);
    }
  }
  return (name: string): string | null => byName.get(name.toLowerCase()) ?? null;
}

/**
 * 노트와 [[링크]] 로 그래프를 만듭니다. 없는 노트를 가리키는 링크는 유령 노드가 됩니다.
 * 두 노트 사이의 선은 방향과 횟수에 상관없이 하나입니다.
 */
export function buildGraph(notes: readonly BrainNote[]): BrainGraph {
  const resolve: (name: string) => string | null = createResolver(notes);
  const ghosts: Map<string, string> = new Map();
  const edges: Map<string, GraphEdge> = new Map();
  const backlinks: Map<string, string[]> = new Map();
  for (const note of notes) {
    for (const link of note.links) {
      const path: string | null = resolve(link);
      const target: string = path ?? `${GHOST_PREFIX}${link.toLowerCase()}`;
      if (path === null && !ghosts.has(target)) {
        ghosts.set(target, link);
      }
      if (target === note.path) {
        continue;
      }
      if (path !== null) {
        backlinks.set(path, [...(backlinks.get(path) ?? []), note.path]);
      }
      const key: string = [note.path, target].sort().join("\n");
      if (!edges.has(key)) {
        edges.set(key, { source: note.path, target: target });
      }
    }
  }
  const degrees: Map<string, number> = new Map();
  for (const edge of edges.values()) {
    degrees.set(edge.source, (degrees.get(edge.source) ?? 0) + 1);
    degrees.set(edge.target, (degrees.get(edge.target) ?? 0) + 1);
  }
  const nodes: GraphNode[] = [
    ...notes.map((note: BrainNote): GraphNode => ({
      id: note.path, name: note.name, folder: note.folder, degree: degrees.get(note.path) ?? 0, isGhost: false,
    })),
    ...[...ghosts].map(([id, name]: [string, string]): GraphNode => ({
      id: id, name: name, folder: "", degree: degrees.get(id) ?? 0, isGhost: true,
    })),
  ];
  return { nodes: nodes, edges: [...edges.values()], backlinks: backlinks };
}
