import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { branchHeadOptions } from "@/features/editor/api/commit";
import { fileSourceOptions } from "@/features/editor/api/file-source";
import { CommitPanel } from "@/features/editor/components/commit-panel";
import { CommitNotice } from "@/features/editor/components/files/commit-notice";
import { FileList } from "@/features/editor/components/files/file-list";
import { OpenFile } from "@/features/editor/components/files/open-file";
import { SentRequests } from "@/features/editor/components/files/sent-requests";
import { TabBar } from "@/features/editor/components/files/tab-bar";
import { WorkbenchIntro } from "@/features/editor/components/files/workbench-intro";
import { useDrafts } from "@/features/editor/hooks/use-drafts";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import { findCommitBlock, LOADING_NEW_CODE } from "@/features/editor/utils/commit-block";
import { getDraftPaths } from "@/features/editor/utils/drafts";
import {
  canShowFile,
  findFileEntry,
  findTabAfterClose,
  getChangedPaths,
  getFilePaths,
  getTabPaths,
} from "@/features/editor/utils/file-list";
import { loadFolded, saveFolded } from "@/lib/fold";
import { CHANGED_FILES_MAX, codeTreeOptions, issueChangedFilesOptions } from "@/lib/github/issue";
import type { ChangedFile, IssueDetail, TreeEntry } from "@/types/shared";
import styles from "./files.module.css";

const EMPTY_ENTRIES: TreeEntry[] = [];
const EMPTY_CHANGES: ChangedFile[] = [];
const LIST_FOLD_KEY = "claude-dashboard-files-list-folded";

interface WorkbenchProps {
  branch: string;
  detail: IssueDetail | null;
}

export function Workbench({ branch, detail }: WorkbenchProps) {
  const address = useFileAddress();
  const { drafts, setDrafts, finishCommit, isSaveFailed } = useDrafts(branch);
  const [isAllFilesShown, setIsAllFilesShown] = useState(false);
  const [isHistoryShown, setIsHistoryShown] = useState(false);
  const [isListFolded, setIsListFolded] = useState(() => loadFolded(LIST_FOLD_KEY));
  const previewRef = useRef<HTMLElement>(null);

  const [uploaded, setUploaded] = useState<{ previousRef: string; sha: string }>();
  const isBranchOpen = detail === null || detail.issue.state === "open";
  const headQuery = useQuery(branchHeadOptions(branch, isBranchOpen));
  const issueRef = detail === null ? "" : getIssueCodeRef(detail);
  const loadedRef = detail === null ? (headQuery.data ?? "") : issueRef;
  const codeRef = uploaded?.previousRef === loadedRef ? uploaded.sha : loadedRef;

  const treeQuery = useQuery(codeTreeOptions(codeRef));
  const changesQuery = useQuery(issueChangedFilesOptions(detail, issueRef));
  const entries = treeQuery.data?.tree ?? EMPTY_ENTRIES;
  const changes = changesQuery.data ?? EMPTY_CHANGES;
  const knownPaths = useMemo(() => getFilePaths(entries), [entries]);
  const changedPaths = useMemo(() => getChangedPaths(changes, knownPaths), [changes, knownPaths]);

  const firstChangedPath = [...changedPaths][0] ?? null;
  const selectedPath = address.path ?? firstChangedPath;
  const { openPaths, removeOpenPath } = useOpenPaths(selectedPath);
  // 주소는 남이 만든 링크일 수 있어 파일 목록에 있는 경로만 읽는다
  const selectedEntry = findFileEntry(entries, selectedPath);
  const canShow = selectedEntry !== null && canShowFile(selectedEntry);
  const sourceQuery = useQuery(fileSourceOptions(codeRef, canShow ? selectedPath : null));

  if (detail === null && headQuery.isLoadingError) {
    return <QueryErrorNotice error={headQuery.error} />;
  }
  if (detail === null && headQuery.data === null) {
    return <NoBranch branch={branch} />;
  }
  if (treeQuery.isPending || changesQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }

  const draftPaths = getDraftPaths(drafts);
  const tabs = getTabPaths(openPaths, draftPaths, selectedPath, knownPaths);
  const commitBlock = treeQuery.isPlaceholderData
    ? LOADING_NEW_CODE
    : findCommitBlock(detail, headQuery.data, codeRef);

  function openFile(path: string) {
    const isImpactShown = address.view === CodeView.IMPACT;
    address.open(path, isImpactShown ? CodeView.IMPACT : CodeView.CODE, false);
  }

  function closeTab(path: string) {
    removeOpenPath(path);
    const nextPath = findTabAfterClose(tabs, path);
    if (path === selectedPath && nextPath !== null) {
      openFile(nextPath);
    }
  }

  function toggleList() {
    setIsListFolded(!isListFolded);
    saveFolded(LIST_FOLD_KEY, !isListFolded);
  }

  return (
    <>
      {detail !== null && <SentRequests comments={detail.comments} />}
      <WorkbenchIntro
        issueNumber={detail?.issue.number ?? null}
        codeRef={codeRef}
        isChangesCut={changes.length === CHANGED_FILES_MAX}
      />
      {treeQuery.data.truncated && (
        <p className={styles.saveFailed} role="status">
          저장소가 커서 파일 목록의 일부만 보여요. 목록에 없는 파일은 GitHub 에서 열어 주세요.
        </p>
      )}
      {changesQuery.error !== null && <QueryErrorNotice error={changesQuery.error} />}
      {headQuery.error !== null && <QueryErrorNotice error={headQuery.error} />}
      {isSaveFailed && (
        <p className={styles.saveFailed} role="alert">
          고친 내용을 이 브라우저에 저장하지 못했어요. 화면을 닫거나 새로 고치면 사라지니, 그 전에
          커밋으로 올려 주세요.
        </p>
      )}
      <CommitNotice
        branch={branch}
        detail={detail}
        committed={drafts.committed}
        codeRef={codeRef}
        isFocusedOnShow={uploaded !== undefined}
        onDismiss={() => setDrafts((set) => ({ ...set, committed: null }))}
      />
      {draftPaths.length > 0 && (
        <CommitPanel
          branch={branch}
          issueNumber={detail?.issue.number ?? null}
          codeRef={codeRef}
          entries={entries}
          drafts={drafts}
          setDrafts={setDrafts}
          commitBlock={commitBlock}
          selectedPath={selectedPath}
          onCommitted={(sha, uploadedDrafts) => {
            finishCommit(sha, uploadedDrafts);
            setUploaded({ previousRef: loadedRef, sha });
          }}
          onLastDraftRemoved={() => previewRef.current?.focus()}
        />
      )}
      <div className={styles.columns} data-list-folded={isListFolded ? "" : undefined}>
        <FileList
          entries={entries}
          changedPaths={changedPaths}
          draftPaths={draftPaths}
          selectedPath={selectedPath}
          isAllFilesShown={isAllFilesShown}
          isFolded={isListFolded}
          onSelect={openFile}
          onAllFilesShownChange={setIsAllFilesShown}
        />
        <section ref={previewRef} className={styles.preview} tabIndex={-1} aria-label="파일 내용">
          <TabBar
            isListFolded={isListFolded}
            onToggleList={toggleList}
            tabs={tabs}
            selectedPath={selectedPath}
            draftPaths={draftPaths}
            onSelect={openFile}
            onClose={closeTab}
          />
          {selectedPath === null ? (
            <NoFilePicked isListFolded={isListFolded} />
          ) : (
            <OpenFile
              detail={detail}
              codeRef={codeRef}
              path={selectedPath}
              entry={selectedEntry}
              sourceQuery={sourceQuery}
              changes={changes}
              knownPaths={knownPaths}
              drafts={drafts}
              setDrafts={setDrafts}
              commitBlock={commitBlock}
              isHistoryShown={isHistoryShown}
              onToggleHistory={() => setIsHistoryShown(!isHistoryShown)}
            />
          )}
        </section>
      </div>
    </>
  );
}

function getIssueCodeRef(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}

function useOpenPaths(selectedPath: string | null) {
  const [openPaths, setOpenPaths] = useState<string[]>([]);
  const [previousPath, setPreviousPath] = useState<string | null>(null);

  // 링크나 뒤로 가기로도 파일이 열려서, 누를 때가 아니라 고른 파일이 달라질 때 더한다
  if (selectedPath !== previousPath) {
    setPreviousPath(selectedPath);
    if (selectedPath !== null && !openPaths.includes(selectedPath)) {
      setOpenPaths([...openPaths, selectedPath]);
    }
  }

  function removeOpenPath(path: string) {
    setOpenPaths(openPaths.filter((openPath) => openPath !== path));
  }

  return { openPaths, removeOpenPath };
}

function NoBranch({ branch }: { branch: string }) {
  return (
    <EmptyState
      compact
      title="이 코드를 찾지 못했어요."
      description={
        <>
          저장소에 <code className="data">{branch}</code> 브랜치가 없어요. 아직 아무것도 올리지 않은
          저장소일 수 있어요.
        </>
      }
    />
  );
}

function NoFilePicked({ isListFolded }: { isListFolded: boolean }) {
  return (
    <div className={styles.blank}>
      <EmptyState
        compact
        title="파일 목록에서 파일을 골라 주세요."
        description={
          isListFolded ? (
            <span className={styles.foldHint}>
              파일 목록은 위의 「파일 목록 펴기」로 펼 수 있어요.
            </span>
          ) : undefined
        }
      />
    </div>
  );
}
