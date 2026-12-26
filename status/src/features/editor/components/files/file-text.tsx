import { type JSX, lazy, type LazyExoticComponent, type ReactNode, Suspense } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import type { CodeEditorProps } from "@/features/editor/components/code-editor";
import { DraftDiff } from "@/features/editor/components/draft-diff";
import { AskDialog } from "@/features/editor/components/files/ask-dialog";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { EditorMissing } from "@/features/editor/components/files/editor-missing";
import { FileNotes } from "@/features/editor/components/files/file-notes";
import { type FileTextInput, type FileTextView, useFileText } from "@/features/editor/hooks/use-file-text";
import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";

interface LoadedEditor {
  readonly default: (props: CodeEditorProps) => JSX.Element;
}

// 편집 칸은 CodeMirror 를 함께 싣고 있어 「파일」에서 파일을 열 때만 받는다
// 배포 뒤 예전 화면이 지워진 조각을 찾는 경우처럼 편집 칸을 받지 못하면, 화면 전체를 깨뜨리지 않고 그 자리에만 알린다
async function loadEditor(): Promise<LoadedEditor> {
  try {
    return { default: (await import("@/features/editor/components/code-editor")).CodeEditor };
  } catch {
    return { default: EditorMissing };
  }
}

const CodeEditor: LazyExoticComponent<(props: CodeEditorProps) => JSX.Element> = lazy(loadEditor);

interface FileTextProps extends FileTextInput {
  readonly jumpKey: string | undefined;
  // 고칠 수 없는 까닭(닫힌 이슈, 고치면 깨지는 파일, 커밋을 올리는 중). 고칠 수 있으면 null
  readonly readOnlyReason: string | null;
  readonly renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
}

/** 파일의 글을 읽어 편집 칸 하나에 그립니다. 고칠 수 없으면 같은 칸이 읽기 전용이에요. 「바뀐 곳」이면 원본과 내 수정의 차이를 그려요. */
export function FileText({jumpKey, readOnlyReason, renderRequestForm, ...input}: FileTextProps): JSX.Element {
  const view: FileTextView = useFileText(input);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "missing") {
    return <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "unshowable") {
    return <CannotShow codeRef={input.codeRef} path={input.path} />;
  }
  if (view.status === "diff") {
    return <DraftDiff path={input.path} diff={view.diff} />;
  }
  return (
    <Suspense fallback={<QueryLoading />}>
      <CodeEditor
        label={`${input.path} 코드`}
        path={input.path}
        value={view.text}
        indent={view.indent}
        onChange={view.changeText}
        readOnly={readOnlyReason !== null}
        markedLines={view.markedLines}
        picked={view.picked}
        jumpKey={jumpKey}
        onAsk={view.ask}
        lineHistory={view.lineHistory}
      >
        <FileNotes view={view} range={input.range} readOnlyReason={readOnlyReason} isIssue={input.detail !== null} />
      </CodeEditor>
      {view.request === null ? <></> : <AskDialog onClose={view.request.onClose}>{renderRequestForm(view.request)}</AskDialog>}
    </Suspense>
  );
}
