// 노트와 노트 사이의 링크를 그래프(점과 선)로 바꾼다. 점 하나가 노트 하나다
import type { BrainGraph, BrainNote, GraphNode } from "@/features/brain/types";
import type { GraphEdge } from "@/types/shared";

export function buildGraph(notes: BrainNote[]): BrainGraph {
  const edgeByPair = new Map<string, GraphEdge>();
  const ghostNames = new Map<string, string>();
  const backlinks = new Map<string, string[]>();

  for (const note of notes) {
    for (const linkedName of note.linkedNames) {
      const linkedPath = findNotePath(notes, linkedName);
      if (linkedPath === note.path) {
        continue;
      }

      const target = linkedPath ?? `ghost:${linkedName.toLowerCase()}`;
      // 두 노트가 서로 링크해도 선은 하나만 긋는다
      const pair = [note.path, target].sort().join("\n");
      if (!edgeByPair.has(pair)) {
        edgeByPair.set(pair, { source: note.path, target });
      }

      if (linkedPath === undefined) {
        ghostNames.set(target, ghostNames.get(target) ?? linkedName);
        continue;
      }
      const sources = backlinks.get(linkedPath) ?? [];
      if (!sources.includes(note.path)) {
        backlinks.set(linkedPath, [...sources, note.path]);
      }
    }
  }

  const edges = [...edgeByPair.values()];
  const noteNodes = notes.map((note) => ({
    id: note.path,
    name: note.name,
    folder: note.folder,
    linkCount: countLinks(edges, note.path),
    isGhost: false,
  }));
  const ghostNodes = [...ghostNames].map(([id, name]) => ({
    id,
    name,
    folder: "",
    linkCount: countLinks(edges, id),
    isGhost: true,
  }));
  return { nodes: [...noteNodes, ...ghostNodes], edges, backlinks };
}

function countLinks(edges: GraphEdge[], id: string): number {
  return edges.filter((edge) => edge.source === id || edge.target === id).length;
}

// Obsidian 처럼 대소문자를 가리지 않고, 이름이 겹치면 경로가 짧은 노트를 고른다
export function findNotePath(notes: BrainNote[], name: string): string | undefined {
  const lowerName = name.toLowerCase();
  const sameNameNotes = notes.filter((note) => note.name.toLowerCase() === lowerName);
  return sameNameNotes.toSorted((left, right) => left.path.length - right.path.length)[0]?.path;
}

export function sortByLinkCount(nodes: GraphNode[]): GraphNode[] {
  return nodes.toSorted((left, right) => right.linkCount - left.linkCount);
}

// 링크가 가장 많은 노트. 링크가 하나도 없으면 고르지 않는다
export function findHubId(nodes: GraphNode[]): string | undefined {
  return sortByLinkCount(nodes).find((node) => !node.isGhost && node.linkCount > 0)?.id;
}

// 점 하나와, 그 점에 선으로 바로 이어진 점들. 그런 점이 그래프에 없으면 undefined
export function findLinkedIds(graph: BrainGraph, id: string | undefined): Set<string> | undefined {
  const node = graph.nodes.find((item) => item.id === id);
  if (node === undefined) {
    return undefined;
  }
  const linkedIds = new Set([node.id]);
  for (const edge of graph.edges) {
    if (edge.source === node.id) {
      linkedIds.add(edge.target);
    }
    if (edge.target === node.id) {
      linkedIds.add(edge.source);
    }
  }
  return linkedIds;
}
