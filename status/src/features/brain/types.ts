import type { GraphEdge } from "@/types/shared";

// GitHub 이 알려 주는 파일이나 폴더 하나. type 이 "blob" 이면 파일, "tree" 면 폴더다
export interface BrainEntry {
  path: string;
  type: string;
  sha: string;
}

export interface BrainFolder {
  branch: string;
  entries: BrainEntry[];
  notePaths: string[];
  // 앞의 몇백 개만 읽으므로 notePaths 보다 적을 수 있다
  notes: BrainNote[];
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

export type PropertyValue = string | string[];

export interface BrainGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  // 노트 경로 -> 그 노트를 가리키는 노트들의 경로
  backlinks: Map<string, string[]>;
}

export interface GraphNode {
  id: string;
  name: string;
  folder: string;
  linkCount: number;
  // 링크는 있는데 아직 쓰지 않은 노트
  isGhost: boolean;
}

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
