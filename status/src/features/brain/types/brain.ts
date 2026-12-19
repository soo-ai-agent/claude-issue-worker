/** git/trees 에서 brain/ 아래만 남긴 항목입니다. 폴더도 들어 있어 폴더 나무를 그릴 수 있습니다. */
export interface BrainEntry {
  readonly path: string;
  readonly type: string;
  // 폴더에는 sha 가 있어도 쓰지 않는다
  readonly sha: string;
}

export interface BrainFile {
  readonly path: string;
  readonly text: string;
}

export interface BrainVault {
  readonly branch: string;
  readonly entries: readonly BrainEntry[];
  // 읽은 노트. 너무 많으면 앞의 일부만 읽는다
  readonly files: readonly BrainFile[];
  readonly noteCount: number;
}

export type PropertyValue = string | readonly string[];

export interface BrainNote {
  readonly path: string;
  readonly name: string;
  // brain/ 바로 아래 폴더. 맨 위 노트는 빈 문자열
  readonly folder: string;
  readonly properties: Readonly<Record<string, PropertyValue>>;
  readonly tags: readonly string[];
  // [[ ]] 안의 노트 이름. 별칭과 제목(#) 은 뗀 것
  readonly links: readonly string[];
  readonly words: number;
}

export interface GraphNode {
  // 노트는 경로, 없는 노트(유령)는 "ghost:" 뒤에 이름
  readonly id: string;
  readonly name: string;
  readonly folder: string;
  readonly degree: number;
  readonly isGhost: boolean;
}

export interface GraphEdge {
  readonly source: string;
  readonly target: string;
}

export interface BrainGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  // 노트 경로 → 그 노트를 링크한 노트 경로들
  readonly backlinks: ReadonlyMap<string, readonly string[]>;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export enum LinkPartKind {
  TEXT = "text",
  LINK = "link",
}

export type LinkPart =
  | { readonly kind: LinkPartKind.TEXT; readonly text: string }
  | { readonly kind: LinkPartKind.LINK; readonly target: string; readonly label: string };

/** Obsidian 콜아웃(> [!note] 제목)의 색입니다. 색만으로 알리지 않게 제목 앞에 종류 이름을 함께 적습니다. */
export enum CalloutTone {
  INFO = "info",
  OK = "ok",
  WARN = "warn",
  DANGER = "danger",
}

export interface Callout {
  // note, tip, warning 처럼 [! ] 안의 낱말을 소문자로 바꾼 것
  readonly type: string;
  readonly label: string;
  readonly tone: CalloutTone;
  // [!type] 뒤의 같은 줄 글. 없으면 빈 문자열
  readonly title: string;
}
