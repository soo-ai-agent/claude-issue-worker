import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { getNoteName } from "@/features/brain/utils/note";
import type { GraphEdge } from "@/types/graph-edge";

interface NoteLink {
  source: string;
  target: string;
  name: string;
  isGhost: boolean;
}

export function buildGraph(notes: readonly BrainNote[]): BrainGraph {
  const links: NoteLink[] = listLinks(notes);
  const edges: GraphEdge[] = makeEdges(links);
  const nodes: GraphNode[] = [...makeNoteNodes(notes, edges), ...makeGhostNodes(links, edges)];
  return { nodes, edges, backlinks: makeBacklinks(links) };
}

function listLinks(notes: readonly BrainNote[]): NoteLink[] {
  const links: NoteLink[] = [];
  for (const note of notes) {
    for (const name of note.linkedNames) {
      const linkedPath: string | undefined = findNotePath(notes, name);
      if (linkedPath === undefined) {
        const ghostId: string = `ghost:${name.toLowerCase()}`;
        links.push({ source: note.path, target: ghostId, name, isGhost: true });
      } else if (linkedPath !== note.path) {
        links.push({ source: note.path, target: linkedPath, name, isGhost: false });
      }
    }
  }
  return links;
}

function makeEdges(links: readonly NoteLink[]): GraphEdge[] {
  const edgeByPair: Map<string, GraphEdge> = new Map<string, GraphEdge>();
  for (const { source, target } of links) {
    const pair: string = [source, target].sort().join("\n");
    if (!edgeByPair.has(pair)) {
      edgeByPair.set(pair, { source, target });
    }
  }
  return [...edgeByPair.values()];
}

function makeBacklinks(links: readonly NoteLink[]): Map<string, string[]> {
  const backlinks: Map<string, string[]> = new Map<string, string[]>();
  const noteLinks: NoteLink[] = links.filter((link: NoteLink): boolean => !link.isGhost);
  for (const { source, target } of noteLinks) {
    const sources: string[] = backlinks.get(target) ?? [];
    if (!sources.includes(source)) {
      backlinks.set(target, [...sources, source]);
    }
  }
  return backlinks;
}

function makeNoteNodes(notes: readonly BrainNote[], edges: readonly GraphEdge[]): GraphNode[] {
  return notes.map((note: BrainNote) => ({
    id: note.path,
    name: note.name,
    folder: note.folder,
    linkCount: countLinks(edges, note.path),
    isGhost: false,
  }));
}

function makeGhostNodes(links: readonly NoteLink[], edges: readonly GraphEdge[]): GraphNode[] {
  const nameById: Map<string, string> = new Map<string, string>();
  for (const { target, name, isGhost } of links) {
    if (isGhost && !nameById.has(target)) {
      nameById.set(target, name);
    }
  }
  return [...nameById].map(([id, name]: [string, string]) => ({
    id,
    name,
    folder: "",
    linkCount: countLinks(edges, id),
    isGhost: true,
  }));
}

function countLinks(edges: readonly GraphEdge[], id: string): number {
  return edges.filter((edge: GraphEdge): boolean => edge.source === id || edge.target === id).length;
}

// Obsidian 처럼 대소문자를 가리지 않고, 이름이 겹치면 경로가 짧은 노트를 고른다
export function findNotePath(notes: readonly BrainNote[], target: string): string | undefined {
  return findShortestPath(notes, target) ?? findShortestPath(notes, getNoteName(target));
}

function findShortestPath(notes: readonly BrainNote[], target: string): string | undefined {
  const pathEnd: string = `/${target}.md`.toLowerCase();
  const foundNotes: BrainNote[] = notes.filter((note: BrainNote): boolean => `/${note.path}`.toLowerCase().endsWith(pathEnd));
  const [shortest] = foundNotes.toSorted((left: BrainNote, right: BrainNote): number => left.path.length - right.path.length);
  return shortest?.path;
}

export function sortByLinkCount(nodes: readonly GraphNode[]): GraphNode[] {
  return nodes.toSorted((left: GraphNode, right: GraphNode): number => right.linkCount - left.linkCount);
}

export function findHubId(nodes: readonly GraphNode[]): string | undefined {
  return sortByLinkCount(nodes).find((node: GraphNode): boolean => !node.isGhost && node.linkCount > 0)?.id;
}

export function findLinkedIds(graph: BrainGraph, id: string | undefined): Set<string> | undefined {
  const node: GraphNode | undefined = graph.nodes.find((item: GraphNode): boolean => item.id === id);
  if (node === undefined) {
    return undefined;
  }
  const linkedIds: Set<string> = new Set([node.id]);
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
