import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { useGetLineHistory } from "@/features/editor/hooks/use-get-line-history";
import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import { CodeView } from "@/features/editor/types/code-view";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { RequestFocus } from "@/features/editor/types/request-focus";
import { clampRange, linesOfRange, linesOfText } from "@/features/editor/utils/code-lines";
import { type Draft, type FileSource, indentOf, toEditorText } from "@/features/editor/utils/drafts";
import { diffLines, type LineDiff } from "@/features/editor/utils/line-diff";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";
import type { LineRange } from "@/utils/line-range";
import { addedLinesOfPatch } from "@/utils/diff-lines";

// 이보다 긴 파일은 화면이 버벅여서 그리지 않고 GitHub 으로 보낸다
const FILE_MAX_LINES: number = 5000;
const NO_LINES: ReadonlySet<number> = new Set();

export interface FileTextInput {
  // 이슈의 작업 브랜치를 보고 있으면 그 이슈. 기본 브랜치면 null(Claude 에게 요청하는 길이 없다)
  readonly detail: IssueDetail | null;
  // 파일을 읽는 기준. 커밋 번호이거나 HEAD(기본 브랜치)
  readonly codeRef: string;
  readonly path: string;
  // 파일의 원문. 고칠 수 있는지 정하는 Workbench 가 이미 받은 것이다. 여기서 다시 받으면 보는 방식을 오갈 때마다 요청이 는다
  readonly sourceQuery: UseQueryResult<FileSource, Error>;
  // 이 이슈에서 바뀐 파일이면 그 변경
  readonly change: ChangedFile | null;
  // 주소가 가리키는 줄(「보낸 수정 요청」에서 올 때)
  readonly range: LineRange | null;
  readonly view: CodeView;
  // 아직 올리지 않은 내 수정. 없으면 null
  readonly draft: Draft | null;
  readonly onEdit: (text: string, original: string) => void;
  // 줄마다 고친 때 보기를 켰는지. 파일을 바꿔도 이어진다
  readonly showsHistory: boolean;
  readonly onToggleHistory: () => void;
}

export type FileTextView =
  | { readonly status: "pending" }
  // 그 커밋에 없는 파일이다
  | { readonly status: "missing" }
  | { readonly status: "error"; readonly error: Error }
  // 글이 아니거나 너무 길다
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
    // 이슈가 열려 있는지. 기본 브랜치면 false
    readonly isOpen: boolean;
    readonly isClean: boolean;
    // 편집 칸의 줄 번호가 올라가 있는 코드와 같은지
    readonly isSameLines: boolean;
    readonly lineCount: number;
    // 열려 있는 요청 칸. 없으면 null
    readonly request: CodeRequestSlot | null;
  };

export function useFileText(input: FileTextInput): FileTextView {
  // Claude 에게 요청하려고 고른 줄. 요청 창이 열려 있는 동안만 있다
  const [asking, setAsking] = useState<LineRange | null>(null);
  const [requestText, setRequestText] = useState<string>("");
  const [openedBy, setOpenedBy] = useState<RequestFocus>("field");
  // 편집 칸이 줄 표시를 다시 그리는 effect 의 의존성이다. 글자를 칠 때마다 새로 만들지 않게 patch 가 바뀔 때만 만든다
  const addedLines: Set<number> = useMemo((): Set<number> => addedLinesOfPatch(input.change?.patch), [input.change?.patch]);
  // 새 커밋의 글을 받는 동안 보이는 앞 커밋의 글(isPlaceholderData)에는 새 커밋의 기록을 붙이지 않는다. 받은 뒤에 읽는다
  const isCurrentText: boolean = input.sourceQuery.data !== undefined && !input.sourceQuery.isPlaceholderData;
  const historyQuery: UseQueryResult<readonly LineHistoryRange[], Error> = useGetLineHistory(
    input.codeRef,
    input.path,
    input.showsHistory && input.view === CodeView.CODE && isCurrentText,
  );

  function close(): void {
    setAsking(null);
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
  const lines: string[] = linesOfText(source);
  // NUL 글자가 있으면 글이 아닌 파일이다. 보여 줄 수 없는 파일은 고칠 수도 없다
  if (lines.length > FILE_MAX_LINES || source.includes("\0")) {
    return { status: "unshowable" };
  }
  const original: string = toEditorText(source);
  if (input.view === CodeView.DIFF) {
    return { status: "diff", diff: diffLines(original, input.draft?.text ?? original) };
  }

  const isOpen: boolean = input.detail?.issue.state === "open";
  // 요청에 싣는 줄 번호와 코드는 올라가 있는 코드 기준이다. 내 수정이 있으면 편집 칸의 줄 번호가 그것과 달라 요청을 막는다.
  // ponytail: 내 수정의 줄을 올라가 있는 줄로 되짚지 않는다. 먼저 올리거나 되돌리면 된다
  const isClean: boolean = input.draft === null;
  // 홀로 있는 \r(옛 맥 줄 끝)은 편집 칸에서 줄바꿈이 되지만 올라가 있는 코드의 줄 번호로는 세지 않는다. 줄이 어긋나므로 줄을 가리키지 않는다
  // 새 커밋의 글을 받는 동안 보이는 앞 커밋의 글(isPlaceholderData)도 줄이 어긋날 수 있다
  const hasOldMacEnds: boolean = /\r(?!\n)/.test(source);
  const isSameLines: boolean = isClean && !input.sourceQuery.isPlaceholderData && !hasOldMacEnds;

  const ask: (range: LineRange, by: RequestFocus) => void = (range: LineRange, by: RequestFocus): void => {
    setOpenedBy(by);
    setAsking(range);
  };
  // 파일의 처음이나 끝을 넘으면 넓힐 줄이 없다
  const growTo: (range: LineRange, by: RequestFocus) => (() => void) | null = (range: LineRange, by: RequestFocus): (() => void) | null =>
    range.start < 1 || range.end > lines.length ? null : (): void => ask(range, by);

  return {
    status: "code",
    text: input.draft?.text ?? original,
    indent: indentOf(source),
    changeText: (text: string): void => input.onEdit(text, source),
    markedLines: isSameLines ? addedLines : NO_LINES,
    picked: isSameLines && input.range !== null && input.range.end <= lines.length ? input.range : null,
    ask: isOpen && isSameLines ? (range: LineRange): void => ask(clampRange(range, lines.length), "field") : null,
    // 줄 끝이 어긋나는 파일은 줄마다의 기록을 제 줄에 붙일 수 없어 버튼을 그리지 않는다
    lineHistory: hasOldMacEnds
      ? null
      : {
        isOn: input.showsHistory,
        onToggle: input.onToggleHistory,
        original: original,
        ranges: isCurrentText ? historyQuery.data : undefined,
        // 받은 기록이 있으면 다시 읽기에 실패해도 그 기록을 계속 그린다
        error: historyQuery.isLoadingError ? historyQuery.error : null,
        onRetry: retryHistory,
      },
    isOpen: isOpen,
    isClean: isClean,
    isSameLines: isSameLines,
    lineCount: lines.length,
    request: asking === null || !isSameLines || input.detail === null
      ? null
      : {
        detail: input.detail,
        path: input.path,
        range: asking,
        base: input.codeRef === "HEAD" ? "기본 브랜치" : input.codeRef.slice(0, 7),
        lines: linesOfRange(lines, asking),
        text: requestText,
        onTextChange: setRequestText,
        focus: openedBy,
        onGrowUp: growTo({ start: asking.start - 1, end: asking.end }, "up"),
        onGrowDown: growTo({ start: asking.start, end: asking.end + 1 }, "down"),
        onClose: close,
      },
  };
}
