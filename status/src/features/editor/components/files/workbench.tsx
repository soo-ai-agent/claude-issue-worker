// 「파일」 화면의 본문. 위에는 알림과 커밋 칸, 왼쪽에는 파일 목록, 오른쪽에는 연 파일을 둔다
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
  // 기본 코드를 볼 때는 이슈가 없어 null 이다
  detail: IssueDetail | null;
}

export function Workbench({ branch, detail }: WorkbenchProps) {
  const address = useFileAddress();
  const { drafts, setDrafts, isSaveFailed } = useDrafts(branch);
  const [showsAllFiles, setShowsAllFiles] = useState(false);
  const [showsHistory, setShowsHistory] = useState(false);
  const [isListFolded, setIsListFolded] = useState(() => loadFolded(LIST_FOLD_KEY));
  const previewRef = useRef<HTMLElement>(null);

  // 여기서 커밋을 올리면, 이슈와 브랜치를 다시 읽을 때까지 올린 커밋의 코드를 보여 준다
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

  // 주소에 파일이 없으면 이 이슈에서 바뀐 첫 파일을 연다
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
    // 영향 범위를 보던 중이면 다음 파일도 영향 범위로 연다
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
        focusOnShow={uploaded !== undefined}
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
          onCommitted={(sha) => setUploaded({ previousRef: loadedRef, sha })}
          onLastDraftRemoved={() => previewRef.current?.focus()}
        />
      )}
      <div className={styles.columns} data-list-folded={isListFolded ? "" : undefined}>
        <FileList
          entries={entries}
          changedPaths={changedPaths}
          draftPaths={draftPaths}
          selectedPath={selectedPath}
          showsAll={showsAllFiles}
          isFolded={isListFolded}
          onSelect={openFile}
          onShowsAllChange={setShowsAllFiles}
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
              showsHistory={showsHistory}
              onToggleHistory={() => setShowsHistory(!showsHistory)}
            />
          )}
        </section>
      </div>
    </>
  );
}

// 이슈의 코드가 어느 커밋인지 정한다. 아직 커밋이 없으면 저장소의 지금 코드(HEAD)다
function getIssueCodeRef(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}

// 연 파일을 차례로 기억해 탭으로 보여 준다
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
