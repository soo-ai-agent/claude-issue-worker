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

// 이보다 큰 파일은 화면이 버벅여서 그리지 않고 GitHub 으로 보낸다
const FILE_MAX_BYTES: number = 1_000_000;
const EMPTY_ENTRIES: readonly TreeEntry[] = [];
const EMPTY_CHANGES: readonly ChangedFile[] = [];

export type WorkbenchView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 저장소에 그 브랜치가 없다
  | { readonly status: "no-branch" }
  | {
    readonly status: "success";
    readonly address: FileAddress;
    readonly codeRef: string;
    // 이번에 연 화면에서 커밋을 올린 적이 있는지
    readonly hasMoved: boolean;
    readonly entries: readonly TreeEntry[];
    readonly lists: FileLists;
    readonly setShowsAll: (showsAll: boolean) => void;
    readonly requests: readonly SentRequest[];
    // 바뀐 파일이 한도를 넘어 「바뀜」 표시가 일부에만 붙었는지
    readonly isChangesCut: boolean;
    // 저장소가 커서 파일 목록의 일부만 받았는지
    readonly isTreeCut: boolean;
    // 다시 받기 실패를 포함해, 바뀐 파일과 브랜치 머리를 읽지 못한 오류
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
    // 다른 파일을 고른다. 「영향 범위」를 보고 있었으면 이어 간다
    readonly select: (path: string) => void;
    // 위와 같지만 늘 같은 함수다. 파일 나무(memo)에 넘긴다
    readonly selectFromTree: (path: string) => void;
    readonly close: (path: string) => void;
    readonly edit: (text: string, original: string) => void;
  };

/**
 * 파일 나무, 탭, 편집 칸, 커밋 칸이 함께 쓰는 값입니다.
 *
 * @param branch - 보는 브랜치. 커밋도 여기에 올려요.
 * @param detail - 그 브랜치가 이슈의 작업 브랜치면 그 이슈. 기본 브랜치면 null.
 */
export function useWorkbench(branch: string, detail: IssueDetail | null, parts: FilesParts): WorkbenchView {
  const address: FileAddress = useFileAddress();
  const [showsAll, setShowsAll] = useState<boolean>(false);
  // 줄마다 고친 때 보기. 다른 파일을 열어도 켠 채로 둔다
  const [showsHistory, setShowsHistory] = useState<boolean>(false);
  const draftSet: Drafts = useDrafts(branch);
  const ref: CodeRefView = useCodeRef(branch, detail);
  const treeQuery: UseQueryResult<CodeTree, Error> = useGetCodeTree(ref.codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  const entries: readonly TreeEntry[] = treeQuery.data?.tree ?? EMPTY_ENTRIES;
  // 바뀐 파일을 읽지 못해도 코드는 보여 준다. 「바뀜」 표시만 빠진다
  const changes: readonly ChangedFile[] = changesQuery.data ?? EMPTY_CHANGES;
  const draftPaths: string[] = draftPathsOf(draftSet.drafts);
  const lists: FileLists = useFileLists(entries, changes, draftPaths, showsAll);
  // 주소에 파일이 없으면 바뀐 파일 가운데 첫째를 연다. 빈 화면에서 시작하지 않게
  const selectedPath: string | null = address.path ?? [...lists.changedPaths][0] ?? null;
  const openPaths: OpenPaths = useOpenPaths(selectedPath);
  // 주소의 파일은 파일 목록에 있을 때만 읽는다. 주소에 적힌 아무 경로로 요청을 보내지 않게
  const selected: TreeEntry | null = entries.find((entry: TreeEntry): boolean => entry.type === "blob" && entry.path === selectedPath) ?? null;
  const canShow: boolean = selected !== null && !isBinaryPath(selected.path) && (selected.size ?? 0) <= FILE_MAX_BYTES;
  const sourceQuery: UseQueryResult<FileSource, Error> = useGetFileSource(ref.codeRef, canShow ? selectedPath : null);
  const isCommitting: boolean = useIsCommitting();
  const selectFromTree: (path: string) => void = useStableSelect(select);

  // 탭이나 나무에서 다른 파일을 골라도 「영향 범위」는 이어 간다. 그 밖에는 「코드」로 연다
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

  // 새 커밋의 파일 목록을 받는 동안은 앞 커밋의 목록이 보인다. 그 목록으로는 「그 사이 바뀐 파일」을 가려낼 수 없으니 올리기를 기다리게 한다
  const block: CommitBlock | null = treeQuery.isPlaceholderData
    ? { reason: "화면이 새 코드를 읽는 중이에요. 잠시 뒤에 올려 주세요.", isLasting: false }
    : commitBlockOf(detail, ref.headQuery.data, ref.codeRef);
  // 이 파일만 고칠 수 없는 까닭(바로 가기, UTF-8 이 아닌 글, 섞인 줄 끝). 고쳐 올리면 고친 곳 말고도 파일이 바뀐다
  const fileEditBlock: string | null = selected === null || !canShow ? null : editBlockOfMode(selected.mode) ?? sourceQuery.data?.editBlock ?? null;
  const readOnlyReason: string | null = (block !== null && block.isLasting ? block.reason : null)
    ?? fileEditBlock
    ?? (isCommitting ? "커밋을 올리는 중이라 잠시 고칠 수 없어요." : null)
    // 새 커밋의 글을 받는 동안 보이는 것은 앞 커밋의 글이다. 그 위에 고치면 새 커밋의 변경을 덮으니 받을 때까지 막는다
    ?? (sourceQuery.isPlaceholderData ? "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요." : null);
  const draft: Draft | null = selectedPath === null ? null : draftSet.drafts.files[selectedPath] ?? null;
  // 바뀐 곳은 내 수정이 있을 때만 있다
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
    // 고칠 수 없을 때(올리는 중 포함) 친 글은 버린다. 편집 칸이 읽기 전용이지만 여기서도 막는다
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
