import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { type CodeRefView, useCodeRef } from "@/features/editor/hooks/use-code-ref";
import { type Drafts, useDrafts } from "@/features/editor/hooks/use-drafts";
import { type FileAddress, useFileAddress } from "@/features/editor/hooks/use-file-address";
import { type FileLists, useFileLists } from "@/features/editor/hooks/use-file-lists";
import { useGetCodeTree } from "@/features/editor/hooks/use-get-code-tree";
import { useGetFileSource } from "@/features/editor/hooks/use-get-file-source";
import { useGetIssueChangedFiles } from "@/features/editor/hooks/use-get-issue-changed-files";
import { useIsCommitting } from "@/features/editor/hooks/use-is-committing";
import { type OpenPaths, useOpenPaths } from "@/features/editor/hooks/use-open-paths";
import { useStableSelect } from "@/features/editor/hooks/use-stable-select";
import { CodeView } from "@/features/editor/types/code-view";
import type { FilesParts } from "@/features/editor/types/files-parts";
import type { OpenFile } from "@/features/editor/types/open-file";
import type { SentRequest } from "@/features/editor/types/sent-request";
import { getCodePath } from "@/features/editor/utils/code-path";
import { type CommitBlock, findCommitBlock } from "@/features/editor/utils/commit-block";
import { type CommitNotice, getCommitNotice } from "@/features/editor/utils/commit-notice";
import { type Draft, getDraftPaths, type DraftSet, findEditBlockByMode, type FileSource, updateDraft } from "@/features/editor/utils/drafts";
import { findTabAfterClose, getTabPaths } from "@/features/editor/utils/file-list";
import { isBinaryPath } from "@/lib/github/contents";
import { CHANGED_FILES_MAX } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";
import type { CodeTree } from "@/types/code-tree";
import type { TreeEntry } from "@/types/tree-entry";

const FILE_MAX_BYTES: number = 1_000_000;
const EMPTY_ENTRIES: readonly TreeEntry[] = [];
const EMPTY_CHANGES: readonly ChangedFile[] = [];

export type WorkbenchView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "no-branch" }
  | {
    readonly status: "success";
    readonly address: FileAddress;
    readonly codeRef: string;
    readonly hasMoved: boolean;
    readonly entries: readonly TreeEntry[];
    readonly lists: FileLists;
    readonly setShowsAll: (showsAll: boolean) => void;
    readonly requests: readonly SentRequest[];
    readonly isChangesCut: boolean;
    readonly isTreeCut: boolean;
    readonly changesError: Error | null;
    readonly headError: Error | null;
    readonly notice: CommitNotice;
    readonly dismissNotice: () => void;
    readonly draftSet: Drafts;
    readonly draftPaths: readonly string[];
    readonly block: CommitBlock | null;
    readonly impactHref: string;
    readonly moveTo: (sha: string) => void;
    readonly tabs: readonly string[];
    readonly selectedPath: string | null;
    readonly openFile: OpenFile;
    readonly showsHistory: boolean;
    readonly toggleHistory: () => void;
    readonly select: (path: string) => void;
    readonly selectFromTree: (path: string) => void;
    readonly close: (path: string) => void;
    readonly edit: (text: string, original: string) => void;
  };

export function useWorkbench(branch: string, detail: IssueDetail | null, parts: FilesParts): WorkbenchView {
  const address: FileAddress = useFileAddress();
  const [showsAll, setShowsAll] = useState<boolean>(false);
  const [showsHistory, setShowsHistory] = useState<boolean>(false);
  const draftSet: Drafts = useDrafts(branch);
  const codeRefView: CodeRefView = useCodeRef(branch, detail);
  const treeQuery: UseQueryResult<CodeTree, Error> = useGetCodeTree(codeRefView.codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  const entries: readonly TreeEntry[] = treeQuery.data?.tree ?? EMPTY_ENTRIES;
  const changes: readonly ChangedFile[] = changesQuery.data ?? EMPTY_CHANGES;
  const draftPaths: string[] = getDraftPaths(draftSet.drafts);
  const lists: FileLists = useFileLists(entries, changes, draftPaths, showsAll);
  const selectedPath: string | null = address.path ?? [...lists.changedPaths][0] ?? null;
  const openPaths: OpenPaths = useOpenPaths(selectedPath);
  // 주소는 남이 만든 링크일 수 있어 파일 목록에 있는 경로만 읽는다
  const selectedEntry: TreeEntry | null = entries.find((entry: TreeEntry): boolean => entry.type === "blob" && entry.path === selectedPath) ?? null;
  const canShow: boolean = selectedEntry !== null && !isBinaryPath(selectedEntry.path) && (selectedEntry.size ?? 0) <= FILE_MAX_BYTES;
  const sourceQuery: UseQueryResult<FileSource, Error> = useGetFileSource(codeRefView.codeRef, canShow ? selectedPath : null);
  const isCommitting: boolean = useIsCommitting();
  const selectFromTree: (path: string) => void = useStableSelect(select);

  function select(path: string): void {
    address.open(path, address.view === CodeView.IMPACT ? CodeView.IMPACT : CodeView.CODE, false);
  }

  function toggleHistory(): void {
    setShowsHistory((shows: boolean): boolean => !shows);
  }

  function dismissNotice(): void {
    draftSet.setDrafts((set: DraftSet): DraftSet => ({ ...set, committed: null }));
  }

  if (detail === null && codeRefView.headQuery.isLoadingError) {
    return { status: "error", error: codeRefView.headQuery.error };
  }
  if (detail === null && codeRefView.headQuery.data === null) {
    return { status: "no-branch" };
  }
  if (treeQuery.isPending || changesQuery.isPending) {
    return { status: "pending" };
  }
  if (treeQuery.isLoadingError) {
    return { status: "error", error: treeQuery.error };
  }

  const block: CommitBlock | null = treeQuery.isPlaceholderData
    ? { reason: "화면이 새 코드를 읽는 중이에요. 잠시 뒤에 올려 주세요.", isLasting: false }
    : findCommitBlock(detail, codeRefView.headQuery.data, codeRefView.codeRef);
  const fileEditBlock: string | null = selectedEntry === null || !canShow ? null : findEditBlockByMode(selectedEntry.mode) ?? sourceQuery.data?.editBlock ?? null;
  const readOnlyReason: string | null = (block !== null && block.isLasting ? block.reason : null)
    ?? fileEditBlock
    ?? (isCommitting ? "커밋을 올리는 중이라 잠시 고칠 수 없어요." : null)
    ?? (sourceQuery.isPlaceholderData ? "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요." : null);
  const draft: Draft | null = selectedPath === null ? null : draftSet.drafts.files[selectedPath] ?? null;
  const canUse: Record<CodeView, boolean> = { [CodeView.CODE]: true, [CodeView.DIFF]: canShow && draft !== null, [CodeView.IMPACT]: true };
  const tabs: string[] = getTabPaths(openPaths.paths, draftPaths, selectedPath, lists.knownPaths);

  const close: (path: string) => void = (path: string): void => {
    openPaths.remove(path);
    const next: string | null = findTabAfterClose(tabs, path);
    if (path === selectedPath && next !== null) {
      select(next);
    }
  };

  const edit: (text: string, original: string) => void = (text: string, original: string): void => {
    if (selectedEntry !== null && readOnlyReason === null) {
      draftSet.setDrafts((set: DraftSet): DraftSet => updateDraft(set, selectedEntry.path, text, original, selectedEntry.sha ?? "", codeRefView.codeRef));
    }
  };

  let openFile: OpenFile = { kind: "none" };
  if (selectedEntry !== null) {
    openFile = {
      kind: "file",
      entry: selectedEntry,
      canShow: canShow,
      view: canUse[address.view] ? address.view : CodeView.CODE,
      canUse: canUse,
      sourceQuery: sourceQuery,
      change: changes.find((change: ChangedFile): boolean => change.filename === selectedEntry.path) ?? null,
      draft: draft,
      readOnlyReason: readOnlyReason,
    };
  } else if (selectedPath !== null) {
    openFile = { kind: "missing", path: selectedPath };
  }

  return {
    status: "success",
    address: address,
    codeRef: codeRefView.codeRef,
    hasMoved: codeRefView.hasMoved,
    entries: entries,
    lists: lists,
    setShowsAll: setShowsAll,
    requests: detail === null ? [] : parts.getSentRequests(detail.comments),
    isChangesCut: changes.length === CHANGED_FILES_MAX,
    isTreeCut: treeQuery.data.truncated,
    changesError: changesQuery.error,
    headError: codeRefView.headQuery.error,
    notice: getCommitNotice(
      detail,
      draftSet.drafts.committed,
      codeRefView.codeRef,
      detail === null ? null : parts.findReviewedSha(detail.pullRequestComments),
      detail === null ? null : parts.findUnreviewedHead(detail.pullRequest, detail.pullRequestComments),
    ),
    dismissNotice: dismissNotice,
    draftSet: draftSet,
    draftPaths: draftPaths,
    block: block,
    impactHref: getCodePath(address.branchParam, selectedPath !== null && draft !== null ? selectedPath : draftPaths[0] ?? "", null, CodeView.IMPACT, true),
    moveTo: codeRefView.moveTo,
    tabs: tabs,
    selectedPath: selectedPath,
    openFile: openFile,
    showsHistory: showsHistory,
    toggleHistory: toggleHistory,
    select: select,
    selectFromTree: selectFromTree,
    close: close,
    edit: edit,
  };
}
