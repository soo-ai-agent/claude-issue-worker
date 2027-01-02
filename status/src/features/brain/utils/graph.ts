import type { BrainGraph, BrainNote, GraphNode } from "@/features/brain/types";
import { getNamedPath, getNoteName, SKILL_FOLDER } from "@/features/brain/utils/note";
import type { GraphEdge } from "@/types/shared";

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
  const skills: BrainNote[] = notes.filter((note: BrainNote): boolean => note.folder === SKILL_FOLDER);
  for (const note of notes) {
    for (const name of note.linkedNames) {
      const linkedPath: string = findNotePath(notes, name);
      if (linkedPath === "") {
        const ghostId: string = `ghost:${name.toLowerCase()}`;
        links.push({ source: note.path, target: ghostId, name, isGhost: true });
      } else if (linkedPath !== note.path) {
        links.push({ source: note.path, target: linkedPath, name, isGhost: false });
      }
    }
    for (const skill of skills) {
      if (skill.path !== note.path && note.mentionedNames.includes(skill.name)) {
        links.push({ source: note.path, target: skill.path, name: skill.name, isGhost: false });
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
  return notes.map(
    (note: BrainNote): GraphNode => ({
      id: note.path,
      name: note.name,
      folder: note.folder,
      linkCount: countLinks(edges, note.path),
      isGhost: false,
    }),
  );
}

function makeGhostNodes(links: readonly NoteLink[], edges: readonly GraphEdge[]): GraphNode[] {
  const nameById: Map<string, string> = new Map<string, string>();
  for (const { target, name, isGhost } of links) {
    if (isGhost && !nameById.has(target)) {
      nameById.set(target, name);
    }
  }
  return [...nameById].map(
    ([id, name]: [string, string]): GraphNode => ({
      id,
      name,
      folder: "",
      linkCount: countLinks(edges, id),
      isGhost: true,
    }),
  );
}

function countLinks(edges: readonly GraphEdge[], id: string): number {
  return edges.filter((edge: GraphEdge): boolean => edge.source === id || edge.target === id).length;
}

// Obsidian 처럼 대소문자를 가리지 않고, 이름이 겹치면 경로가 짧은 노트를 고른다
export function findNotePath(notes: readonly BrainNote[], target: string): string {
  return findShortestPath(notes, target) || findShortestPath(notes, getNoteName(target));
}

function findShortestPath(notes: readonly BrainNote[], target: string): string {
  const pathEnd: string = `/${target}.md`.toLowerCase();
  const foundNotes: BrainNote[] = notes.filter((note: BrainNote): boolean => `/${getNamedPath(note.path)}`.toLowerCase().endsWith(pathEnd));
  const foundPaths: string[] = foundNotes.map((note: BrainNote): string => note.path);
  const [shortest = ""]: string[] = foundPaths.toSorted((left: string, right: string): number => left.length - right.length);
  return shortest;
}

export function sortByLinkCount<Node extends GraphNode>(nodes: readonly Node[]): Node[] {
  return nodes.toSorted((left: Node, right: Node): number => right.linkCount - left.linkCount);
}

export function findHubId(nodes: readonly GraphNode[]): string {
  return sortByLinkCount(nodes).find((node: GraphNode): boolean => !node.isGhost && node.linkCount > 0)?.id ?? "";
}

export function getLinkedIds(edges: readonly GraphEdge[], id: string): Set<string> {
  const linkedIds: Set<string> = new Set([id]);
  for (const edge of edges) {
    if (edge.source === id) {
      linkedIds.add(edge.target);
    }
    if (edge.target === id) {
      linkedIds.add(edge.source);
    }
  }
  return linkedIds;
}
