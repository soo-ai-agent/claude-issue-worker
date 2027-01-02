import type { GraphEdge, Point, TreeEntry } from "@/types/shared";

export interface BrainFolder {
  branch: string;
  entries: TreeEntry[];
  notePaths: string[];
  notes: BrainNote[];
}

export interface BrainNote {
  path: string;
  name: string;
  folder: string;
  properties: Record<string, PropertyValue>;
  linkedNames: string[];
  mentionedNames: string[];
  wordCount: number;
}

export interface BrainSkill {
  note: BrainNote;
  location: string;
  text: string;
  link: string;
}

export interface BrainSkillGroup extends BrainSkill {
  skills: BrainSkill[];
}

export type PropertyValue = string | string[];

export interface BrainGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  backlinks: Map<string, string[]>;
}

export interface GraphNode {
  id: string;
  name: string;
  folder: string;
  linkCount: number;
  isGhost: boolean;
}

export interface PlacedNode extends GraphNode, Point {}

export enum LinkPartKind {
  TEXT = "text",
  LINK = "link",
}

// note-view.module.css 의 data-tone 규칙과 같아야 한다
export enum CalloutTone {
  INFO = "info",
  OK = "ok",
  WARN = "warn",
  DANGER = "danger",
}
