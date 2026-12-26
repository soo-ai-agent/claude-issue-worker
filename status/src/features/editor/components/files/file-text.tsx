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

// 새로 배포하면 예전 화면이 찾는 코드 조각이 지워져 import 가 실패할 수 있다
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
  readonly readOnlyReason: string | null;
  readonly renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
}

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
