import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { useGetLineHistory } from "@/features/editor/hooks/use-get-line-history";
import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import { CodeView } from "@/features/editor/types/code-view";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { RequestFocus } from "@/features/editor/types/request-focus";
import { limitRange, getLinesInRange, splitLines } from "@/features/editor/utils/code-lines";
import { type Draft, type FileSource, getIndent, hasOldMacLineEnd, makeEditorText } from "@/features/editor/utils/drafts";
import { makeLineDiff, type LineDiff } from "@/features/editor/utils/line-diff";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";
import type { LineRange } from "@/utils/line-range";
import { readAddedLines } from "@/utils/diff-lines";

const FILE_MAX_LINES: number = 5000;
const NO_LINES: ReadonlySet<number> = new Set();

export interface FileTextInput {
  readonly detail: IssueDetail | null;
  readonly codeRef: string;
  readonly path: string;
  readonly sourceQuery: UseQueryResult<FileSource, Error>;
  readonly change: ChangedFile | null;
  readonly range: LineRange | null;
  readonly view: CodeView;
  readonly draft: Draft | null;
  readonly onEdit: (text: string, original: string) => void;
  readonly showsHistory: boolean;
  readonly onToggleHistory: () => void;
}

export type FileTextView =
  | { readonly status: "pending" }
  | { readonly status: "missing" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "unshowable" }
  | { readonly status: "diff"; readonly diff: LineDiff }
  | {
    readonly status: "code";
    readonly text: string;
    readonly indent: string;
    readonly changeText: (text: string) => void;
    readonly markedLines: ReadonlySet<number>;
    readonly picked: LineRange | null;
    readonly ask: ((range: LineRange) => void) | null;
    readonly lineHistory: LineHistoryView | null;
    readonly isOpen: boolean;
    readonly isClean: boolean;
    readonly isSameLines: boolean;
    readonly lineCount: number;
    readonly request: CodeRequestSlot | null;
  };

export function useFileText(input: FileTextInput): FileTextView {
  const [requestRange, setRequestRange] = useState<LineRange | null>(null);
  const [requestText, setRequestText] = useState<string>("");
  const [requestFocus, setRequestFocus] = useState<RequestFocus>("field");
  const addedLines: Set<number> = useMemo((): Set<number> => readAddedLines(input.change?.patch), [input.change?.patch]);
  const isCurrentText: boolean = input.sourceQuery.data !== undefined && !input.sourceQuery.isPlaceholderData;
  const historyQuery: UseQueryResult<readonly LineHistoryRange[], Error> = useGetLineHistory(
    input.codeRef,
    input.path,
    input.showsHistory && input.view === CodeView.CODE && isCurrentText,
  );

  function openRequest(range: LineRange, focus: RequestFocus): void {
    setRequestFocus(focus);
    setRequestRange(range);
  }

  function closeRequest(): void {
    setRequestRange(null);
  }

  function retryHistory(): void {
    void historyQuery.refetch();
  }

  if (input.sourceQuery.isPending) {
    return { status: "pending" };
  }
  if (input.sourceQuery.isLoadingError) {
    return isNotFound(input.sourceQuery.error) ? { status: "missing" } : { status: "error", error: input.sourceQuery.error };
  }
  const source: string = input.sourceQuery.data.text;
  const lines: string[] = splitLines(source);
  if (lines.length > FILE_MAX_LINES || source.includes("\0")) {
    return { status: "unshowable" };
  }
  const original: string = makeEditorText(source);
  if (input.view === CodeView.DIFF) {
    return { status: "diff", diff: makeLineDiff(original, input.draft?.text ?? original) };
  }

  const isOpen: boolean = input.detail?.issue.state === "open";
  const isClean: boolean = input.draft === null;
  // \r 하나로 끝나는 옛 줄은 편집 칸에서만 줄바꿈이라 GitHub 의 줄 번호와 어긋난다
  const hasOldMacEnds: boolean = hasOldMacLineEnd(source);
  const isSameLines: boolean = isClean && isCurrentText && !hasOldMacEnds;

  function makeGrowAction(range: LineRange, focus: RequestFocus): (() => void) | null {
    const isInFile: boolean = range.start >= 1 && range.end <= lines.length;
    return isInFile ? (): void => openRequest(range, focus) : null;
  }

  const lineHistory: LineHistoryView = {
    isOn: input.showsHistory,
    onToggle: input.onToggleHistory,
    original: original,
    ranges: isCurrentText ? historyQuery.data : undefined,
    error: historyQuery.isLoadingError ? historyQuery.error : null,
    onRetry: retryHistory,
  };

  let request: CodeRequestSlot | null = null;
  if (requestRange !== null && isSameLines && input.detail !== null) {
    request = {
      detail: input.detail,
      path: input.path,
      range: requestRange,
      codeVersion: input.codeRef === "HEAD" ? "기본 브랜치" : input.codeRef.slice(0, 7),
      lines: getLinesInRange(lines, requestRange),
      text: requestText,
      onTextChange: setRequestText,
      focus: requestFocus,
      onGrowUp: makeGrowAction({ start: requestRange.start - 1, end: requestRange.end }, "up"),
      onGrowDown: makeGrowAction({ start: requestRange.start, end: requestRange.end + 1 }, "down"),
      onClose: closeRequest,
    };
  }

  return {
    status: "code",
    text: input.draft?.text ?? original,
    indent: getIndent(source),
    changeText: (text: string): void => input.onEdit(text, source),
    markedLines: isSameLines ? addedLines : NO_LINES,
    picked: isSameLines && input.range !== null && input.range.end <= lines.length ? input.range : null,
    ask: isOpen && isSameLines ? (range: LineRange): void => openRequest(limitRange(range, lines.length), "field") : null,
    lineHistory: hasOldMacEnds ? null : lineHistory,
    isOpen: isOpen,
    isClean: isClean,
    isSameLines: isSameLines,
    lineCount: lines.length,
    request: request,
  };
}
