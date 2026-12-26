import { type JSX, type RefObject, useRef } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { CommitPanel } from "@/features/editor/components/commit-panel";
import { CommitNoticeView } from "@/features/editor/components/files/commit-notice-view";
import { FileList } from "@/features/editor/components/files/file-list";
import { FilePreview } from "@/features/editor/components/files/file-preview";
import { SentRequests } from "@/features/editor/components/files/sent-requests";
import { WorkbenchIntro } from "@/features/editor/components/files/workbench-intro";
import { type ListFold, useListFold } from "@/features/editor/hooks/use-list-fold";
import { useWorkbench, type WorkbenchView } from "@/features/editor/hooks/use-workbench";
import { CodeView } from "@/features/editor/types/code-view";
import type { FilesParts } from "@/features/editor/types/files-parts";
import { codePath } from "@/features/editor/utils/code-path";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";

interface WorkbenchProps {
  // 보는 브랜치. 커밋도 여기에 올린다
  readonly branch: string;
  // 그 브랜치가 이슈의 작업 브랜치면 그 이슈. 기본 브랜치면 null
  readonly detail: IssueDetail | null;
  readonly parts: FilesParts;
}

/** 브랜치 하나의 파일을 열어 보고 고치는 자리입니다. 위에 안내와 커밋 칸, 아래에 파일 나무와 편집 칸을 그려요. */
export function Workbench({branch, detail, parts}: WorkbenchProps): JSX.Element {
  const view: WorkbenchView = useWorkbench(branch, detail, parts);
  const fold: ListFold = useListFold();
  const previewRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "no-branch") {
    return <EmptyState compact title="이 코드를 찾지 못했어요." description={<>저장소에 <code className="data">{branch}</code> 브랜치가 없어요. 아직 아무것도 올리지 않은 저장소일 수 있어요.</>} />;
  }
  return (
    <>
      <SentRequests branch={view.address.branchParam} requests={view.requests} />
      <WorkbenchIntro issueNumber={detail?.issue.number ?? null} codeRef={view.codeRef} isChangesCut={view.isChangesCut} />
      {view.isTreeCut
        ? <p className={styles.saveFailed} role="status">저장소가 커서 파일 목록의 일부만 보여요. 목록에 없는 파일은 GitHub 에서 열어 주세요.</p>
        : <></>}
      {view.changesError === null ? <></> : <QueryErrorNotice error={view.changesError} />}
      {view.headError === null ? <></> : <QueryErrorNotice error={view.headError} />}
      {view.draftSet.isSaveFailed
        ? (
          <p className={styles.saveFailed} role="alert">
            고친 내용을 이 브라우저에 저장하지 못했어요. 화면을 닫거나 새로 고치면 사라지니, 그 전에 커밋으로 올려 주세요.
          </p>
        )
        : <></>}
      <CommitNoticeView branch={branch} notice={view.notice} focusOnShow={view.hasMoved} onDismiss={view.dismissNotice} />
      {view.draftPaths.length === 0
        ? <></>
        : (
          <CommitPanel
            branch={branch}
            issueNumber={detail?.issue.number ?? null}
            codeRef={view.codeRef}
            entries={view.entries}
            drafts={view.draftSet.drafts}
            setDrafts={view.draftSet.setDrafts}
            block={view.block}
            hrefOf={(path: string, isDiff: boolean): string => codePath(view.address.branchParam, path, null, isDiff ? CodeView.DIFF : CodeView.CODE)}
            impactHref={view.impactHref}
            onCommitted={view.moveTo}
            onEmptied={(): void => previewRef.current?.focus()}
          />
        )}
      <div className={styles.columns} data-list-folded={fold.isFolded ? "" : undefined}>
        <FileList
          entries={view.lists.shownEntries}
          selectedPath={view.selectedPath}
          pathParam={view.address.path}
          changedPaths={view.lists.changedPaths}
          editedPaths={view.lists.editedPaths}
          isOnlyChanged={view.lists.isOnlyChanged}
          isFolded={fold.isFolded}
          onSelect={view.selectFromTree}
          onShowAll={view.setShowsAll}
          renderTree={parts.renderTree}
        />
        <FilePreview sectionRef={previewRef} view={view} detail={detail} fold={fold} parts={parts} />
      </div>
    </>
  );
}
