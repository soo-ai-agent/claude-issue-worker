import type { UseMutationResult } from "@tanstack/react-query";
import { type Dispatch, type FormEvent, type RefObject, type SetStateAction, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { type CommitRequest, useCommitFiles } from "@/features/editor/hooks/use-commit-files";
import { type CommitBlock, refusedReasonOf } from "@/features/editor/utils/commit-block";
import { commitMessageOf, conflictsOf, draftPathsOf, type DraftSet, rebased, withoutDrafts, withoutUploaded } from "@/features/editor/utils/drafts";
import { isNoAccess } from "@/lib/error-message";
import type { TreeEntry } from "@/types/tree-entry";

export interface CommitPanelInput {
  // 올릴 브랜치. 화면이 보여 주는 브랜치다
  readonly branch: string;
  // 그 브랜치가 이슈의 작업 브랜치면 이슈 번호. 기본 브랜치면 null
  readonly issueNumber: number | null;
  // 화면이 보여 주는 커밋. 내 수정의 기준이다
  readonly codeRef: string;
  readonly entries: readonly TreeEntry[];
  readonly drafts: DraftSet;
  readonly setDrafts: Dispatch<SetStateAction<DraftSet>>;
  // 올릴 수 없는 까닭. 올려도 되면 null
  readonly block: CommitBlock | null;
  readonly onCommitted: (sha: string) => void;
  // 마지막 수정까지 버려 이 칸이 사라졌다. 누른 버튼도 사라졌으니 부르는 쪽이 키보드 포커스를 데려간다
  readonly onEmptied: () => void;
}

export interface CommitPanelView {
  readonly panelRef: RefObject<HTMLElement | null>;
  readonly paths: readonly string[];
  // 고치기 시작한 뒤 다른 커밋이 고친(또는 지운) 파일
  readonly conflicts: readonly string[];
  // 고치기 시작한 뒤에 새 커밋이 올라왔는지
  readonly isBaseMoved: boolean;
  readonly acceptBase: () => void;
  readonly form: CommitForm;
  // 되돌릴지 묻는 중인 파일. 없으면 null
  readonly revertPath: string | null;
  readonly askRevert: (path: string) => void;
  readonly cancelRevert: () => void;
  readonly revert: (path: string) => void;
  // 기본 브랜치에 올리기 전 확인 창이 열려 있는지
  readonly isConfirming: boolean;
  readonly cancelUpload: () => void;
  readonly confirmUpload: () => void;
}

/** 커밋 메시지를 적고 올리는 칸의 값입니다. */
export interface CommitForm {
  readonly type: string;
  readonly title: string;
  readonly description: string;
  readonly changeType: (type: string) => void;
  readonly changeTitle: (title: string) => void;
  readonly changeDescription: (description: string) => void;
  // 지금 올릴 수 없는 까닭. 올릴 수 있으면 null
  readonly blockedReason: string | null;
  readonly canSubmit: boolean;
  readonly isPending: boolean;
  readonly error: Error | null;
  // 토큰에 코드를 쓸 권한이 없어 실패했는지
  readonly needsWrite: boolean;
  // GitHub 이 바로 올리기를 거절한 이유(없으면 빈 글자). 거절이 아니면 null
  readonly refusedReason: string | null;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
}

export function useCommitPanel(input: CommitPanelInput): CommitPanelView {
  const commit: UseMutationResult<string, Error, CommitRequest> = useCommitFiles(input.branch, input.issueNumber);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [type, setType] = useState<string>("fix");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [revertPath, setRevertPath] = useState<string | null>(null);
  const panelRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const conflicts: string[] = conflictsOf(input.drafts, input.entries);
  const blockedReason: string | null = input.block?.reason ?? (conflicts.length > 0 ? "위의 「그 사이 바뀐 파일」을 먼저 정해 주세요." : null);

  // 수정을 버리면 누른 버튼이 사라져 키보드 포커스가 문서 맨 위로 떨어진다. 이 칸으로, 칸도 사라졌으면 파일 칸으로 데려온다.
  // 확인 창이 떠 있는 동안은 창 밖으로 포커스를 옮길 수 없다. 창이 닫힌 화면을 바로 그리게 한 뒤(flushSync) 옮긴다
  function changeDrafts(change: (set: DraftSet) => DraftSet): void {
    flushSync((): void => {
      input.setDrafts(change);
      setRevertPath(null);
    });
    if (panelRef.current === null) {
      input.onEmptied();
    } else {
      panelRef.current.focus();
    }
  }

  function upload(): void {
    // 확인 창이 열려 있는 사이에 막는 까닭이 생겼을 수 있다(다른 커밋이 같은 파일을 고침). 창의 버튼으로도 올리지 않는다
    if (blockedReason !== null || commit.isPending) {
      return;
    }
    const request: CommitRequest = { base: input.codeRef, message: commitMessageOf(type, title, description), drafts: input.drafts.files, entries: input.entries };
    commit.mutate(request, {
      onSuccess: (sha: string, sent: CommitRequest): void => {
        // 올린 글과 같은 수정만 비운다. 올리는 동안 편집 칸은 잠기지만, 다른 탭에서 더 고친 글이 있으면 남긴다
        input.setDrafts((set: DraftSet): DraftSet => ({ ...withoutUploaded(set, sent.drafts), committed: sha }));
        setTitle("");
        setDescription("");
        input.onCommitted(sha);
      },
    });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (blockedReason !== null || commit.isPending || title.trim() === "") {
      return;
    }
    // 기본 브랜치는 테스트와 리뷰 없이 바로 반영된다. 한 번 더 묻는다
    if (input.issueNumber === null) {
      setIsConfirming(true);
      return;
    }
    upload();
  }

  function confirmUpload(): void {
    setIsConfirming(false);
    upload();
  }

  return {
    panelRef: panelRef,
    paths: draftPathsOf(input.drafts),
    conflicts: conflicts,
    isBaseMoved: input.drafts.base !== input.codeRef,
    acceptBase: (): void => changeDrafts((set: DraftSet): DraftSet => rebased(set, input.entries, input.codeRef)),
    form: {
      type: type,
      title: title,
      description: description,
      changeType: setType,
      changeTitle: setTitle,
      changeDescription: setDescription,
      blockedReason: blockedReason,
      canSubmit: blockedReason === null && title.trim() !== "",
      isPending: commit.isPending,
      error: commit.error,
      needsWrite: isNoAccess(commit.error),
      refusedReason: refusedReasonOf(commit.error),
      submit: submit,
    },
    revertPath: revertPath,
    askRevert: setRevertPath,
    cancelRevert: (): void => setRevertPath(null),
    revert: (path: string): void => changeDrafts((set: DraftSet): DraftSet => withoutDrafts(set, [path])),
    isConfirming: isConfirming,
    cancelUpload: (): void => setIsConfirming(false),
    confirmUpload: confirmUpload,
  };
}
