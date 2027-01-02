import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type ComponentType, lazy, Suspense, useMemo, useState, type JSX, type LazyExoticComponent } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import type { FormFocus } from "@/features/dashboard/components/code-request-form";
import { lineHistoryOptions } from "@/features/editor/api/line-history";
import type { CodeEditorProps } from "@/features/editor/components/code-editor";
import { DraftDiff } from "@/features/editor/components/draft-diff";
import { AskDialog } from "@/features/editor/components/files/ask-dialog";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { useFileAddress, type FileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView, type LineHistoryView, type LineHistoryRange } from "@/features/editor/types";
import { limitRange, splitLines } from "@/features/editor/utils/code-lines";
import { type Draft, type FileSource, getIndent, hasOldMacLineEnd, makeEditorText } from "@/features/editor/utils/drafts";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/shared";
import { readAddedLines } from "@/utils/diff-lines";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import styles from "./files.module.css";

const FILE_MAX_LINES: number = 5000;
const NO_LINES: Set<number> = new Set<number>();

const CodeEditor: LazyExoticComponent<ComponentType<CodeEditorProps>> = lazy(async (): Promise<{ default: ComponentType<CodeEditorProps> }> => {
  try {
    return { default: (await import("@/features/editor/components/code-editor")).CodeEditor };
  } catch {
    // 새로 배포하면 예전 화면이 찾는 코드 조각이 지워져 받지 못할 수 있다
    return { default: EditorMissing };
  }
});

interface FileTextProps {
  detail: IssueDetail | null;
  codeRef: string;
  path: string;
  sourceQuery: UseQueryResult<FileSource>;
  patch: string;
  view: CodeView;
  draft: Draft | null;
  readOnlyReason: string;
  onEdit: (text: string, original: string) => void;
  isHistoryShown: boolean;
  onToggleHistory: () => void;
}

export function FileText({ detail, codeRef, path, sourceQuery, patch, view, draft, readOnlyReason, onEdit, isHistoryShown, onToggleHistory }: FileTextProps): JSX.Element {
  const { range: linkedRange, jumpKey }: FileAddress = useFileAddress();
  const [askedRange, setAskedRange] = useState<LineRange | null>(null);
  const [askText, setAskText] = useState<string>("");
  const [askFocus, setAskFocus] = useState<FormFocus>("field");
  const addedLines: Set<number> = useMemo((): Set<number> => readAddedLines(patch), [patch]);
  const isCurrentText: boolean = sourceQuery.data !== undefined && !sourceQuery.isPlaceholderData;
  const shouldReadHistory: boolean = isHistoryShown && view === CodeView.CODE && isCurrentText;
  const historyQuery: UseQueryResult<LineHistoryRange[], Error> = useQuery(lineHistoryOptions(codeRef, path, shouldReadHistory));

  if (sourceQuery.isPending) {
    return <QueryLoading />;
  }
  if (sourceQuery.isLoadingError && isNotFound(sourceQuery.error)) {
    return <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />;
  }
  if (sourceQuery.isLoadingError) {
    return <QueryErrorNotice error={sourceQuery.error} />;
  }
  const source: string = sourceQuery.data.text;
  const lines: string[] = splitLines(source);
  if (lines.length > FILE_MAX_LINES || source.includes("\0")) {
    return <CannotShow codeRef={codeRef} path={path} />;
  }
  const original: string = makeEditorText(source);
  const text: string = draft?.text ?? original;
  if (view === CodeView.DIFF) {
    return <DraftDiff path={path} original={original} text={text} />;
  }

  const isIssueOpen: boolean = detail !== null && detail.issue.state === "open";
  // \r 하나로 끝나는 옛 줄은 편집 칸에서만 줄바꿈이라 GitHub 의 줄 번호와 어긋난다
  const hasOldMacEnds: boolean = hasOldMacLineEnd(source);
  const hasSameLineNumbers: boolean = draft === null && isCurrentText && !hasOldMacEnds;
  const isLinkedRangeInFile: boolean = linkedRange !== null && linkedRange.end <= lines.length;
  const pickedRange: LineRange | null = hasSameLineNumbers && isLinkedRangeInFile ? linkedRange : null;
  const missingRangeLabel: string = draft === null && linkedRange !== null && !isLinkedRangeInFile ? getRangeLabel(linkedRange) : "";
  const markedLines: Set<number> = hasSameLineNumbers ? addedLines : NO_LINES;

  function getLineHistoryView(): LineHistoryView {
    if (hasOldMacEnds) {
      return { status: "unavailable" };
    }
    if (!isHistoryShown) {
      return { status: "off" };
    }
    if (historyQuery.isLoadingError) {
      return { status: "error", error: historyQuery.error, onRetry: (): void => void historyQuery.refetch() };
    }
    if (historyQuery.isPending || !isCurrentText) {
      return { status: "pending" };
    }
    return { status: "success", ranges: historyQuery.data };
  }

  function openAskDialog(range: LineRange, focus: FormFocus): void {
    setAskFocus(focus);
    setAskedRange(range);
  }

  return (
    <Suspense fallback={<QueryLoading />}>
      <CodeEditor
        label={`${path} 코드`}
        path={path}
        value={text}
        original={original}
        indent={getIndent(source)}
        onChange={(newText: string): void => onEdit(newText, source)}
        isReadOnly={readOnlyReason !== ""}
        markedLines={markedLines}
        picked={pickedRange}
        jumpKey={jumpKey}
        canAsk={isIssueOpen && hasSameLineNumbers}
        onAsk={(range: LineRange): void => openAskDialog(limitRange(range, lines.length), "field")}
        lineHistory={getLineHistoryView()}
        onToggleHistory={onToggleHistory}
      >
        <EditorNotes
          isIssueOpen={isIssueOpen}
          isIssueClosed={detail !== null && !isIssueOpen}
          readOnlyReason={readOnlyReason}
          hasDraft={draft !== null}
          hasSameLineNumbers={hasSameLineNumbers}
          missingRangeLabel={missingRangeLabel}
          hasMarkedLines={markedLines.size > 0}
        />
      </CodeEditor>
      {detail !== null && askedRange !== null && hasSameLineNumbers ? (
        <AskDialog
          detail={detail}
          codeRef={codeRef}
          path={path}
          lines={lines}
          range={askedRange}
          focus={askFocus}
          text={askText}
          onTextChange={setAskText}
          onRangeChange={openAskDialog}
          onClose={(): void => setAskedRange(null)}
        />
      ) : (
        <></>
      )}
    </Suspense>
  );
}

interface EditorNotesProps {
  isIssueOpen: boolean;
  isIssueClosed: boolean;
  readOnlyReason: string;
  hasDraft: boolean;
  hasSameLineNumbers: boolean;
  missingRangeLabel: string;
  hasMarkedLines: boolean;
}

function EditorNotes({ isIssueOpen, isIssueClosed, readOnlyReason, hasDraft, hasSameLineNumbers, missingRangeLabel, hasMarkedLines }: EditorNotesProps): JSX.Element {
  return (
    <>
      {readOnlyReason !== "" ? (
        <p className={styles.noEdit} role="status">
          <strong>읽기만 할 수 있어요.</strong> {readOnlyReason}
          {isIssueClosed ? (
            <>
              {" "}
              <Link to="/issues/new">새 이슈 맡기기</Link>
            </>
          ) : (
            <></>
          )}
        </p>
      ) : (
        <></>
      )}
      {isIssueOpen && hasDraft ? <p className={styles.note}>Claude 에게 요청하려면 먼저 고친 것을 올리거나 되돌려 주세요.</p> : <></>}
      {isIssueOpen && !hasDraft && !hasSameLineNumbers ? <p className={styles.note}>이 파일은 줄 번호가 올라가 있는 코드와 달라서, 줄을 골라 Claude 에게 요청할 수 없어요.</p> : <></>}
      {missingRangeLabel !== "" ? (
        <p className={styles.note} role="status">
          그 뒤로 코드가 바뀌어 {missingRangeLabel}을 찾지 못했어요.
        </p>
      ) : (
        <></>
      )}
      {hasMarkedLines ? (
        <p className={styles.note}>
          <span className={styles.legend}>초록 줄</span>은 이 이슈에서 바뀐 줄이에요.
        </p>
      ) : (
        <></>
      )}
    </>
  );
}

function EditorMissing(): JSX.Element {
  return (
    <p className={styles.missingNote} role="alert">
      편집 칸을 불러오지 못했어요. 화면을 새로 고쳐 주세요.
    </p>
  );
}
