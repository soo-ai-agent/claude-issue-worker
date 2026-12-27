import type { IssueDetail, TreeEntry, ChangedFile } from "@/types/shared";
import type { LineRange } from "@/utils/line-range";
import type { RefObject, ReactNode } from "react";
import type { Comment, PullRequest } from "@/types/github";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Draft, FileSource } from "@/features/editor/utils/drafts";

export interface CodeRequestSlot {
  detail: IssueDetail;
  path: string;
  range: LineRange;
  codeVersion: string;
  lines: string[];
  text: string;
  onTextChange: (text: string) => void;
  focus: RequestFocus;
  onGrowUp: (() => void) | null;
  onGrowDown: (() => void) | null;
  onClose: () => void;
}

export enum CodeView {
  CODE = "code",
  DIFF = "diff",
  IMPACT = "impact",
}

export interface FileTreeSlot {
  entries: TreeEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  markedPaths: Set<string>;
  editedPaths: Set<string>;
  expandAll: boolean;
  currentRef: RefObject<HTMLButtonElement | null>;
}

export interface FilesParts {
  renderTree: (slot: FileTreeSlot) => ReactNode;
  renderImpact: (slot: ImpactSlot) => ReactNode;
  renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
  getSentRequests: (comments: Comment[]) => SentRequest[];
  findReviewedSha: (comments: Comment[]) => string | null;
  findUnreviewedSha: (pullRequest: PullRequest | null, comments: Comment[]) => string | null;
}

export interface ImpactSlot {
  pr: number | null;
  isBorrowed: boolean;
  codeRef: string;
  paths: string[];
  isDirty: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
  emptyAction?: ReactNode;
}

export interface LineChange {
  sha: string;
  title: string;
  committedAt: string;
  author: string;
  url: string;
}

export interface LineHistoryRange {
  startLine: number;
  endLine: number;
  change: LineChange;
}

export interface LineHistoryView {
  isOn: boolean;
  onToggle: () => void;
  original: string;
  ranges: LineHistoryRange[] | undefined;
  error: Error | null;
  onRetry: () => void;
}

export type OpenFile =
  | { kind: "none" }
  | { kind: "missing"; path: string }
  | {
      kind: "file";
      entry: TreeEntry;
      canShow: boolean;
      view: CodeView;
      canUse: Record<CodeView, boolean>;
      sourceQuery: UseQueryResult<FileSource, Error>;
      change: ChangedFile | null;
      draft: Draft | null;
      readOnlyReason: string | null;
    };

export type RequestFocus = "field" | "up" | "down";

export interface SentRequest {
  path: string;
  range: LineRange;
  text: string;
  createdAt: string;
  url: string;
  hasStartAfter: boolean;
}
