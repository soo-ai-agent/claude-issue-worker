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
import { codePath } from "@/features/editor/utils/code-path";
import { type CommitBlock, commitBlockOf } from "@/features/editor/utils/commit-block";
import { type CommitNotice, commitNoticeOf } from "@/features/editor/utils/commit-notice";
import { type Draft, draftPathsOf, type DraftSet, editBlockOfMode, type FileSource, withDraft } from "@/features/editor/utils/drafts";
import { pathAfterClose, tabPathsOf } from "@/features/editor/utils/file-list";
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
  const ref: CodeRefView = useCodeRef(branch, detail);
  const treeQuery: UseQueryResult<CodeTree, Error> = useGetCodeTree(ref.codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  const entries: readonly TreeEntry[] = treeQuery.data?.tree ?? EMPTY_ENTRIES;
  const changes: readonly ChangedFile[] = changesQuery.data ?? EMPTY_CHANGES;
  const draftPaths: string[] = draftPathsOf(draftSet.drafts);
  const lists: FileLists = useFileLists(entries, changes, draftPaths, showsAll);
  const selectedPath: string | null = address.path ?? [...lists.changedPaths][0] ?? null;
  const openPaths: OpenPaths = useOpenPaths(selectedPath);
  // 주소는 남이 만든 링크일 수 있어 파일 목록에 있는 경로만 읽는다
  const selected: TreeEntry | null = entries.find((entry: TreeEntry): boolean => entry.type === "blob" && entry.path === selectedPath) ?? null;
  const canShow: boolean = selected !== null && !isBinaryPath(selected.path) && (selected.size ?? 0) <= FILE_MAX_BYTES;
  const sourceQuery: UseQueryResult<FileSource, Error> = useGetFileSource(ref.codeRef, canShow ? selectedPath : null);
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

  if (detail === null && ref.headQuery.isLoadingError) {
    return { status: "error", error: ref.headQuery.error };
  }
  if (detail === null && ref.headQuery.data === null) {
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
    : commitBlockOf(detail, ref.headQuery.data, ref.codeRef);
  const fileEditBlock: string | null = selected === null || !canShow ? null : editBlockOfMode(selected.mode) ?? sourceQuery.data?.editBlock ?? null;
  const readOnlyReason: string | null = (block !== null && block.isLasting ? block.reason : null)
    ?? fileEditBlock
    ?? (isCommitting ? "커밋을 올리는 중이라 잠시 고칠 수 없어요." : null)
    ?? (sourceQuery.isPlaceholderData ? "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요." : null);
  const draft: Draft | null = selectedPath === null ? null : draftSet.drafts.files[selectedPath] ?? null;
  const canUse: Record<CodeView, boolean> = { [CodeView.CODE]: true, [CodeView.DIFF]: canShow && draft !== null, [CodeView.IMPACT]: true };
  const tabs: string[] = tabPathsOf(openPaths.paths, draftPaths, selectedPath, lists.knownPaths);

  const close: (path: string) => void = (path: string): void => {
    openPaths.remove(path);
    const next: string | null = pathAfterClose(tabs, path);
    if (path === selectedPath && next !== null) {
      select(next);
    }
  };

  const edit: (text: string, original: string) => void = (text: string, original: string): void => {
    if (selected !== null && readOnlyReason === null) {
      draftSet.setDrafts((set: DraftSet): DraftSet => withDraft(set, selected.path, text, original, selected.sha ?? "", ref.codeRef));
    }
  };

  let openFile: OpenFile = { kind: "none" };
  if (selected !== null) {
    openFile = {
      kind: "file",
      entry: selected,
      canShow: canShow,
      view: canUse[address.view] ? address.view : CodeView.CODE,
      canUse: canUse,
      sourceQuery: sourceQuery,
      change: changes.find((change: ChangedFile): boolean => change.filename === selected.path) ?? null,
      draft: draft,
      readOnlyReason: readOnlyReason,
    };
  } else if (selectedPath !== null) {
    openFile = { kind: "missing", path: selectedPath };
  }

  return {
    status: "success",
    address: address,
    codeRef: ref.codeRef,
    hasMoved: ref.hasMoved,
    entries: entries,
    lists: lists,
    setShowsAll: setShowsAll,
    requests: detail === null ? [] : parts.sentRequestsOf(detail.comments),
    isChangesCut: changes.length === CHANGED_FILES_MAX,
    isTreeCut: treeQuery.data.truncated,
    changesError: changesQuery.error,
    headError: ref.headQuery.error,
    notice: commitNoticeOf(
      detail,
      draftSet.drafts.committed,
      ref.codeRef,
      detail === null ? null : parts.reviewedShaOf(detail.pullRequestComments),
      detail === null ? null : parts.unreviewedHeadOf(detail.pullRequest, detail.pullRequestComments),
    ),
    dismissNotice: dismissNotice,
    draftSet: draftSet,
    draftPaths: draftPaths,
    block: block,
    impactHref: codePath(address.branchParam, selectedPath !== null && draft !== null ? selectedPath : draftPaths[0] ?? "", null, CodeView.IMPACT, true),
    moveTo: ref.moveTo,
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
