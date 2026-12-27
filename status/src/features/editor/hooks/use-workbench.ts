import { useState } from "react";

import { useCodeRef } from "@/features/editor/hooks/use-code-ref";
import { type Drafts, useDrafts } from "@/features/editor/hooks/use-drafts";
import { type FileAddress, useFileAddress } from "@/features/editor/hooks/use-file-address";
import { type FileLists, useFileLists } from "@/features/editor/hooks/use-file-lists";
import { useGetCodeTree } from "@/features/editor/hooks/use-get-code-tree";
import { useGetFileSource } from "@/features/editor/hooks/use-get-file-source";
import { useGetIssueChangedFiles } from "@/features/editor/hooks/use-get-issue-changed-files";
import { useIsCommitting } from "@/features/editor/hooks/use-is-committing";
import { useOpenPaths } from "@/features/editor/hooks/use-open-paths";
import { useStableSelect } from "@/features/editor/hooks/use-stable-select";
import { CodeView } from "@/features/editor/types/code-view";
import type { FilesParts } from "@/features/editor/types/files-parts";
import type { OpenFile } from "@/features/editor/types/open-file";
import type { SentRequest } from "@/features/editor/types/sent-request";
import { getCodePath } from "@/features/editor/utils/code-path";
import { type CommitBlock, findCommitBlock, findReadOnlyReason, LOADING_NEW_CODE } from "@/features/editor/utils/commit-block";
import { type CommitNotice, getCommitNotice } from "@/features/editor/utils/commit-notice";
import { getDraftPaths, type DraftSet, findEditBlock, updateDraft } from "@/features/editor/utils/drafts";
import { canShowFile, findFileEntry, findTabAfterClose, getTabPaths } from "@/features/editor/utils/file-list";
import { CHANGED_FILES_MAX } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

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
  const address = useFileAddress();
  const [showsAll, setShowsAll] = useState(false);
  const [showsHistory, setShowsHistory] = useState(false);
  const draftSet = useDrafts(branch);
  const codeRefView = useCodeRef(branch, detail);
  const treeQuery = useGetCodeTree(codeRefView.codeRef);
  const changesQuery = useGetIssueChangedFiles(detail);
  const entries = treeQuery.data?.tree ?? EMPTY_ENTRIES;
  const changes = changesQuery.data ?? EMPTY_CHANGES;
  const draftPaths = getDraftPaths(draftSet.drafts);
  const lists = useFileLists(entries, changes, draftPaths, showsAll);
  const selectedPath = address.path ?? [...lists.changedPaths][0] ?? null;
  const openPaths = useOpenPaths(selectedPath);
  // 주소는 남이 만든 링크일 수 있어 파일 목록에 있는 경로만 읽는다
  const selectedEntry = findFileEntry(entries, selectedPath);
  const canShow = selectedEntry !== null && canShowFile(selectedEntry);
  const sourceQuery = useGetFileSource(codeRefView.codeRef, canShow ? selectedPath : null);
  const isCommitting = useIsCommitting();
  const selectFromTree = useStableSelect(select);

  function select(path: string) {
    address.open(path, address.view === CodeView.IMPACT ? CodeView.IMPACT : CodeView.CODE, false);
  }

  function toggleHistory() {
    setShowsHistory((shows) => !shows);
  }

  function dismissNotice() {
    draftSet.setDrafts((set): DraftSet => ({ ...set, committed: null }));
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

  const block = treeQuery.isPlaceholderData ? LOADING_NEW_CODE : findCommitBlock(detail, codeRefView.headQuery.data, codeRefView.codeRef);
  const fileEditBlock = selectedEntry !== null && canShow ? findEditBlock(selectedEntry.mode, sourceQuery.data) : null;
  const readOnlyReason = findReadOnlyReason(block, fileEditBlock, isCommitting, sourceQuery.isPlaceholderData);
  const draft = selectedPath === null ? null : draftSet.drafts.files[selectedPath] ?? null;
  const impactPath = selectedPath !== null && draft !== null ? selectedPath : draftPaths[0] ?? "";
  const canUse: Record<CodeView, boolean> = { [CodeView.CODE]: true, [CodeView.DIFF]: canShow && draft !== null, [CodeView.IMPACT]: true };
  const reviewedSha = detail === null ? null : parts.findReviewedSha(detail.pullRequestComments);
  const unreviewedSha = detail === null ? null : parts.findUnreviewedSha(detail.pullRequest, detail.pullRequestComments);
  const tabs = getTabPaths(openPaths.paths, draftPaths, selectedPath, lists.knownPaths);

  const close: (path: string) => void = (path: string) => {
    openPaths.remove(path);
    const next = findTabAfterClose(tabs, path);
    if (path === selectedPath && next !== null) {
      select(next);
    }
  };

  const edit: (text: string, original: string) => void = (text: string, original: string) => {
    if (selectedEntry !== null && readOnlyReason === null) {
      draftSet.setDrafts((set) => updateDraft(set, selectedEntry.path, text, original, selectedEntry.sha ?? "", codeRefView.codeRef));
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
      change: changes.find((change) => change.filename === selectedEntry.path) ?? null,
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
    notice: getCommitNotice(detail, draftSet.drafts.committed, codeRefView.codeRef, reviewedSha, unreviewedSha),
    dismissNotice: dismissNotice,
    draftSet: draftSet,
    draftPaths: draftPaths,
    block: block,
    impactHref: getCodePath(address.branchParam, impactPath, null, CodeView.IMPACT, true),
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
