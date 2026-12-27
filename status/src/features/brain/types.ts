import type { GraphEdge } from "@/types/shared";

export interface BrainEntry {
  path: string;
  type: string;
  sha: string;
}

export interface BrainFile {
  path: string;
  text: string;
}

export interface BrainGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  backlinks: Map<string, string[]>;
}

export interface BrainNote {
  path: string;
  name: string;
  folder: string;
  properties: Record<string, PropertyValue>;
  tags: string[];
  linkedNames: string[];
  wordCount: number;
}

export interface BrainVault {
  branch: string;
  entries: BrainEntry[];
  files: BrainFile[];
  noteCount: number;
}

export enum CalloutTone {
  INFO = "info",
  OK = "ok",
  WARN = "warn",
  DANGER = "danger",
}

export interface Callout {
  type: string;
  label: string;
  tone: CalloutTone;
  title: string;
}

export interface GraphNode {
  id: string;
  name: string;
  folder: string;
  linkCount: number;
  isGhost: boolean;
}

export enum LinkPartKind {
  TEXT = "text",
  LINK = "link",
}

export interface NoteTreeSlot {
  entries: BrainEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
}

export type PropertyValue = string | string[];
