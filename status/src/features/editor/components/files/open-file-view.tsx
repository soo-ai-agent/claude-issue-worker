import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { FileText } from "@/features/editor/components/files/file-text";
import { ImpactPane } from "@/features/editor/components/files/impact-pane";
import type { WorkbenchView } from "@/features/editor/hooks/use-workbench";
import { CodeView } from "@/features/editor/types/code-view";
import type { FilesParts } from "@/features/editor/types/files-parts";
import type { OpenFile } from "@/features/editor/types/open-file";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";

interface OpenFileViewProps {
  readonly view: Extract<WorkbenchView, { readonly status: "success" }>;
  readonly detail: IssueDetail | null;
  readonly parts: FilesParts;
}

export function OpenFileView({view, detail, parts}: OpenFileViewProps): JSX.Element {
  const openFile: OpenFile = view.openFile;
  if (openFile.kind === "none") {
    return <></>;
  }
  if (openFile.kind === "missing") {
    return (
      <div className={styles.blank}>
        <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
      </div>
    );
  }
  if (openFile.view === CodeView.IMPACT) {
    return <ImpactPane view={view} path={openFile.entry.path} detail={detail} renderImpact={parts.renderImpact} />;
  }
  if (!openFile.canShow) {
    return <div className={styles.blank}><CannotShow codeRef={view.codeRef} path={openFile.entry.path} /></div>;
  }
  return (
    <FileText
      key={openFile.entry.path}
      detail={detail}
      codeRef={view.codeRef}
      path={openFile.entry.path}
      sourceQuery={openFile.sourceQuery}
      change={openFile.change}
      range={view.address.range}
      jumpKey={view.address.jumpKey}
      view={openFile.view}
      draft={openFile.draft}
      onEdit={view.edit}
      readOnlyReason={openFile.readOnlyReason}
      showsHistory={view.showsHistory}
      onToggleHistory={view.toggleHistory}
      renderRequestForm={parts.renderRequestForm}
    />
  );
}
