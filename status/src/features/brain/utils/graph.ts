import type { BrainGraph, BrainNote, GraphNode } from "@/features/brain/types";
import { getNoteName } from "@/features/brain/utils/note";
import type { GraphEdge } from "@/types/shared";

interface NoteLink {
  source: string;
  target: string;
  name: string;
  isGhost: boolean;
}

export function buildGraph(notes: BrainNote[]): BrainGraph {
  const links = listLinks(notes);
  const edges = makeEdges(links);
  const nodes = [...makeNoteNodes(notes, edges), ...makeGhostNodes(links, edges)];
  return { nodes, edges, backlinks: makeBacklinks(links) };
}

function listLinks(notes: BrainNote[]): NoteLink[] {
  const links: NoteLink[] = [];
  for (const note of notes) {
    for (const name of note.linkedNames) {
      const linkedPath = findNotePath(notes, name);
      if (linkedPath === undefined) {
        const ghostId = `ghost:${name.toLowerCase()}`;
        links.push({ source: note.path, target: ghostId, name, isGhost: true });
      } else if (linkedPath !== note.path) {
        links.push({ source: note.path, target: linkedPath, name, isGhost: false });
      }
    }
  }
  return links;
}

function makeEdges(links: NoteLink[]): GraphEdge[] {
  const edgeByPair = new Map<string, GraphEdge>();
  for (const { source, target } of links) {
    const pair = [source, target].sort().join("\n");
    if (!edgeByPair.has(pair)) {
      edgeByPair.set(pair, { source, target });
    }
  }
  return [...edgeByPair.values()];
}

function makeBacklinks(links: NoteLink[]): Map<string, string[]> {
  const backlinks = new Map<string, string[]>();
  const noteLinks = links.filter((link) => !link.isGhost);
  for (const { source, target } of noteLinks) {
    const sources = backlinks.get(target) ?? [];
    if (!sources.includes(source)) {
      backlinks.set(target, [...sources, source]);
    }
  }
  return backlinks;
}

function makeNoteNodes(notes: BrainNote[], edges: GraphEdge[]): GraphNode[] {
  return notes.map((note) => ({
    id: note.path,
    name: note.name,
    folder: note.folder,
    linkCount: countLinks(edges, note.path),
    isGhost: false,
  }));
}

function makeGhostNodes(links: NoteLink[], edges: GraphEdge[]): GraphNode[] {
  const nameById = new Map<string, string>();
  for (const { target, name, isGhost } of links) {
    if (isGhost && !nameById.has(target)) {
      nameById.set(target, name);
    }
  }
  return [...nameById].map(([id, name]) => ({
    id,
    name,
    folder: "",
    linkCount: countLinks(edges, id),
    isGhost: true,
  }));
}

function countLinks(edges: GraphEdge[], id: string): number {
  return edges.filter((edge) => edge.source === id || edge.target === id).length;
}

// Obsidian 처럼 대소문자를 가리지 않고, 이름이 겹치면 경로가 짧은 노트를 고른다
export function findNotePath(notes: BrainNote[], target: string): string | undefined {
  return findShortestPath(notes, target) ?? findShortestPath(notes, getNoteName(target));
}

function findShortestPath(notes: BrainNote[], target: string): string | undefined {
  const pathEnd = `/${target}.md`.toLowerCase();
  const foundNotes = notes.filter((note) => `/${note.path}`.toLowerCase().endsWith(pathEnd));
  const [shortest] = foundNotes.toSorted((left, right) => left.path.length - right.path.length);
  return shortest?.path;
}

export function sortByLinkCount(nodes: GraphNode[]): GraphNode[] {
  return nodes.toSorted((left, right) => right.linkCount - left.linkCount);
}

export function findHubId(nodes: GraphNode[]): string | undefined {
  return sortByLinkCount(nodes).find((node) => !node.isGhost && node.linkCount > 0)?.id;
}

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
