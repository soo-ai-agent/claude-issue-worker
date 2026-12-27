// 연 파일의 글. 고치는 칸(코드)이나, 내가 바꾼 줄만 모은 것(바뀐 곳)을 보여 준다
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type ComponentType, lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { lineHistoryOptions } from "@/features/editor/api/line-history";
import type { CodeEditorProps } from "@/features/editor/components/code-editor";
import { DraftDiff } from "@/features/editor/components/draft-diff";
import { AskDialog, type GrowFocus } from "@/features/editor/components/files/ask-dialog";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import { limitRange, splitLines } from "@/features/editor/utils/code-lines";
import {
  type Draft,
  type FileSource,
  getIndent,
  hasOldMacLineEnd,
  makeEditorText,
} from "@/features/editor/utils/drafts";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/shared";
import { readAddedLines } from "@/utils/diff-lines";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import styles from "./files.module.css";

const FILE_MAX_LINES = 5000;
const NO_LINES = new Set<number>();

// 편집 칸은 커서 이 화면을 열 때 따로 받는다
const CodeEditor = lazy(async (): Promise<{ default: ComponentType<CodeEditorProps> }> => {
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
  // 이 이슈에서 바뀐 곳을 GitHub 이 diff 로 적은 글
  patch: string | undefined;
  view: CodeView;
  draft: Draft | undefined;
  readOnlyReason: string | null;
  onEdit: (text: string, original: string) => void;
  showsHistory: boolean;
  onToggleHistory: () => void;
}

export function FileText({
  detail,
  codeRef,
  path,
  sourceQuery,
  patch,
  view,
  draft,
  readOnlyReason,
  onEdit,
  showsHistory,
  onToggleHistory,
}: FileTextProps) {
  const { range: linkedRange, jumpKey } = useFileAddress();
  // Claude 에게 고쳐 달라고 고른 줄. 값이 있으면 요청 창이 떠 있다
  const [askedRange, setAskedRange] = useState<LineRange | null>(null);
  const [askText, setAskText] = useState("");
  const [askFocus, setAskFocus] = useState<GrowFocus>("field");
  const addedLines = useMemo(() => readAddedLines(patch), [patch]);
  // 새 커밋의 글을 받는 동안에는 앞 커밋의 글이 대신 들어 있다
  const isCurrentText = sourceQuery.data !== undefined && !sourceQuery.isPlaceholderData;
  const needsHistory = showsHistory && view === CodeView.CODE && isCurrentText;
  const historyQuery = useQuery(lineHistoryOptions(codeRef, path, needsHistory));

  if (sourceQuery.isPending) {
    return <QueryLoading />;
  }
  if (sourceQuery.isLoadingError && isNotFound(sourceQuery.error)) {
    return (
      <EmptyState
        compact
        title="이 파일을 찾지 못했어요."
        description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요."
      />
    );
  }
  if (sourceQuery.isLoadingError) {
    return <QueryErrorNotice error={sourceQuery.error} />;
  }
  const source = sourceQuery.data.text;
  const lines = splitLines(source);
  if (lines.length > FILE_MAX_LINES || source.includes("\0")) {
    return <CannotShow codeRef={codeRef} path={path} />;
  }
  const original = makeEditorText(source);
  const text = draft?.text ?? original;
  if (view === CodeView.DIFF) {
    return <DraftDiff path={path} original={original} text={text} />;
  }

  const isIssueOpen = detail !== null && detail.issue.state === "open";
  // \r 하나로 끝나는 옛 줄은 편집 칸에서만 줄바꿈이라 GitHub 의 줄 번호와 어긋난다
  const hasOldMacEnds = hasOldMacLineEnd(source);
  const hasSameLineNumbers = draft === undefined && isCurrentText && !hasOldMacEnds;
  const isLinkedRangeInFile = linkedRange !== null && linkedRange.end <= lines.length;
  const markedLines = hasSameLineNumbers ? addedLines : NO_LINES;

  function openAskDialog(range: LineRange, focus: GrowFocus) {
    setAskFocus(focus);
    setAskedRange(range);
  }

  return (
    <Suspense fallback={<QueryLoading />}>
      <CodeEditor
        label={`${path} 코드`}
        path={path}
        value={text}
        indent={getIndent(source)}
        onChange={(newText) => onEdit(newText, source)}
        readOnly={readOnlyReason !== null}
        markedLines={markedLines}
        picked={hasSameLineNumbers && isLinkedRangeInFile ? linkedRange : null}
        jumpKey={jumpKey}
        canAsk={isIssueOpen && hasSameLineNumbers}
        onAsk={(range) => openAskDialog(limitRange(range, lines.length), "field")}
        lineHistory={
          hasOldMacEnds
            ? null
            : {
                isOn: showsHistory,
                onToggle: onToggleHistory,
                original,
                ranges: isCurrentText ? historyQuery.data : undefined,
                error: historyQuery.isLoadingError ? historyQuery.error : null,
                onRetry: () => void historyQuery.refetch(),
              }
        }
      >
        {readOnlyReason !== null && (
          <p className={styles.noEdit} role="status">
            <strong>읽기만 할 수 있어요.</strong> {readOnlyReason}
            {detail !== null && !isIssueOpen && (
              <>
                {" "}
                <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
              </>
            )}
          </p>
        )}
        {isIssueOpen && draft !== undefined && (
          <p className={styles.note}>
            Claude 에게 요청하려면 먼저 고친 것을 올리거나 되돌려 주세요.
          </p>
        )}
        {isIssueOpen && draft === undefined && !hasSameLineNumbers && (
          <p className={styles.note}>
            이 파일은 줄 번호가 올라가 있는 코드와 달라서, 줄을 골라 Claude 에게 요청할 수 없어요.
          </p>
        )}
        {draft === undefined && linkedRange !== null && !isLinkedRangeInFile && (
          <p className={styles.note} role="status">
            그 뒤로 코드가 바뀌어 {getRangeLabel(linkedRange)}을 찾지 못했어요.
          </p>
        )}
        {markedLines.size > 0 && (
          <p className={styles.note}>
            <span className={styles.legend}>초록 줄</span>은 이 이슈에서 바뀐 줄이에요.
          </p>
        )}
      </CodeEditor>
      {detail !== null && askedRange !== null && hasSameLineNumbers && (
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
          onClose={() => setAskedRange(null)}
        />
      )}
    </Suspense>
  );
}

function EditorMissing() {
  return (
    <p className={styles.missingNote} role="alert">
      편집 칸을 불러오지 못했어요. 화면을 새로 고쳐 주세요.
    </p>
  );
}
