import type { UseMutationResult } from "@tanstack/react-query";
import { type Dispatch, type FormEvent, type RefObject, type SetStateAction, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { type CommitRequest, useCommitFiles } from "@/features/editor/hooks/use-commit-files";
import { type CommitBlock, findRefusedReason, findUploadBlockReason } from "@/features/editor/utils/commit-block";
import { makeCommitMessage, getConflictPaths, getDraftPaths, type DraftSet, moveDraftsToBase, removeDrafts, removeUploadedDrafts } from "@/features/editor/utils/drafts";
import { isNoAccess } from "@/lib/error-message";
import type { TreeEntry } from "@/types/tree-entry";

export interface CommitPanelInput {
  readonly branch: string;
  readonly issueNumber: number | null;
  readonly codeRef: string;
  readonly entries: readonly TreeEntry[];
  readonly drafts: DraftSet;
  readonly setDrafts: Dispatch<SetStateAction<DraftSet>>;
  readonly block: CommitBlock | null;
  readonly onCommitted: (sha: string) => void;
  readonly onLastDraftRemoved: () => void;
}

export interface CommitPanelView {
  readonly panelRef: RefObject<HTMLElement | null>;
  readonly paths: readonly string[];
  readonly conflicts: readonly string[];
  readonly isBaseMoved: boolean;
  readonly acceptBase: () => void;
  readonly form: CommitForm;
  readonly revertPath: string | null;
  readonly askRevert: (path: string) => void;
  readonly cancelRevert: () => void;
  readonly revert: (path: string) => void;
  readonly isConfirmingUpload: boolean;
  readonly cancelUpload: () => void;
  readonly confirmUpload: () => void;
}

export interface CommitForm {
  readonly type: string;
  readonly title: string;
  readonly description: string;
  readonly changeType: (type: string) => void;
  readonly changeTitle: (title: string) => void;
  readonly changeDescription: (description: string) => void;
  readonly blockedReason: string | null;
  readonly canSubmit: boolean;
  readonly isPending: boolean;
  readonly error: Error | null;
  readonly hasNoWriteAccess: boolean;
  readonly refusedReason: string | null;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
}

export function useCommitPanel(input: CommitPanelInput): CommitPanelView {
  const commit: UseMutationResult<string, Error, CommitRequest> = useCommitFiles(input.branch, input.issueNumber);
  const [isConfirmingUpload, setIsConfirmingUpload] = useState<boolean>(false);
  const [type, setType] = useState<string>("fix");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [revertPath, setRevertPath] = useState<string | null>(null);
  const panelRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const conflicts: string[] = getConflictPaths(input.drafts, input.entries);
  const blockedReason: string | null = findUploadBlockReason(input.block, conflicts);
  const canSubmit: boolean = blockedReason === null && title.trim() !== "";

  // 확인 창이 떠 있으면 창 밖으로 포커스를 옮길 수 없어, 창이 닫힌 화면부터 그린다
  function changeDrafts(change: (set: DraftSet) => DraftSet): void {
    flushSync((): void => {
      input.setDrafts(change);
      setRevertPath(null);
    });
    if (panelRef.current === null) {
      input.onLastDraftRemoved();
    } else {
      panelRef.current.focus();
    }
  }

  function upload(): void {
    if (blockedReason !== null || commit.isPending) {
      return;
    }
    const request: CommitRequest = {
      baseSha: input.codeRef,
      message: makeCommitMessage(type, title, description),
      drafts: input.drafts.files,
      entries: input.entries,
    };
    commit.mutate(request, {
      onSuccess: (sha: string, sent: CommitRequest): void => {
        input.setDrafts((set: DraftSet): DraftSet => ({ ...removeUploadedDrafts(set, sent.drafts), committed: sha }));
        setTitle("");
        setDescription("");
        input.onCommitted(sha);
      },
    });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit || commit.isPending) {
      return;
    }
    if (input.issueNumber === null) {
      setIsConfirmingUpload(true);
    } else {
      upload();
    }
  }

  function confirmUpload(): void {
    setIsConfirmingUpload(false);
    upload();
  }

  return {
    panelRef: panelRef,
    paths: getDraftPaths(input.drafts),
    conflicts: conflicts,
    isBaseMoved: input.drafts.base !== input.codeRef,
    acceptBase: (): void => changeDrafts((set: DraftSet): DraftSet => moveDraftsToBase(set, input.entries, input.codeRef)),
    form: {
      type: type,
      title: title,
      description: description,
      changeType: setType,
      changeTitle: setTitle,
      changeDescription: setDescription,
      blockedReason: blockedReason,
      canSubmit: canSubmit,
      isPending: commit.isPending,
      error: commit.error,
      hasNoWriteAccess: isNoAccess(commit.error),
      refusedReason: findRefusedReason(commit.error),
      submit: submit,
    },
    revertPath: revertPath,
    askRevert: setRevertPath,
    cancelRevert: (): void => setRevertPath(null),
    revert: (path: string): void => changeDrafts((set: DraftSet): DraftSet => removeDrafts(set, [path])),
    isConfirmingUpload: isConfirmingUpload,
    cancelUpload: (): void => setIsConfirmingUpload(false),
    confirmUpload: confirmUpload,
  };
}
