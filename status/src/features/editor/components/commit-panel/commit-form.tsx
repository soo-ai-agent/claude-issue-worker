import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useId, useState, type ChangeEvent, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { COMMIT_TYPES } from "@/config/engine";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { BranchRefusedError } from "@/features/editor/api/commit";
import styles from "@/features/editor/components/commit-panel.module.css";
import { useCommitFiles, type CommitRequest } from "@/features/editor/hooks/use-commit-files";
import { type Draft, type DraftSet, makeCommitMessage } from "@/features/editor/utils/drafts";
import { isNoAccess } from "@/lib/error-message";
import type { TreeEntry } from "@/types/tree-entry";
import baseStyles from "@/components/ui/base.module.css";

const TITLE_MAX: number = 72;

interface CommitFormProps {
  branch: string;
  issueNumber: number | null;
  codeRef: string;
  entries: TreeEntry[];
  drafts: DraftSet;
  blockedReason: string | null;
  onCommitted: (sha: string, uploaded: Record<string, Draft>) => void;
}

export function CommitForm({ branch, issueNumber, codeRef, entries, drafts, blockedReason, onCommitted }: CommitFormProps): JSX.Element {
  const commit: UseMutationResult<string, Error, CommitRequest> = useCommitFiles(branch, issueNumber, finishUpload);
  const [type, setType] = useState<string>("fix");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const formId: string = useId();
  const isDefault: boolean = issueNumber === null;
  const fileCount: number = Object.keys(drafts.files).length;
  const canSubmit: boolean = blockedReason === null && title.trim() !== "";

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit || commit.isPending) {
      return;
    }
    if (isDefault) {
      setIsConfirming(true);
    } else {
      upload();
    }
  }

  function confirmUpload(): void {
    setIsConfirming(false);
    upload();
  }

  function upload(): void {
    // 확인 창을 띄워 둔 사이에 올릴 수 없게 됐을 수 있다
    if (blockedReason !== null || commit.isPending) {
      return;
    }
    const message: string = makeCommitMessage(type, title, description);
    commit.mutate({ baseSha: codeRef, message, drafts: drafts.files, entries });
  }

  function finishUpload(sha: string, uploaded: Record<string, Draft>): void {
    onCommitted(sha, uploaded);
    setTitle("");
    setDescription("");
  }

  return (
    <>
      <form className={styles.form} onSubmit={submit}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={`${formId}-type`}>커밋 종류</label>
            <select id={`${formId}-type`} value={type} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => setType(event.target.value)}>
              {COMMIT_TYPES.map(
                ([name, label]: [string, string]): JSX.Element => (
                  <option key={name} value={name}>
                    {label} ({name})
                  </option>
                ),
              )}
            </select>
          </div>
          <div className={styles.growField}>
            <label htmlFor={`${formId}-subject`}>제목</label>
            <input
              id={`${formId}-subject`}
              type="text"
              required
              maxLength={TITLE_MAX}
              value={title}
              placeholder="예: 빈 장바구니 안내 문구 고침"
              aria-describedby={`${formId}-preview`}
              onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setTitle(event.target.value)}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor={`${formId}-body`}>설명 (선택)</label>
          <textarea
            id={`${formId}-body`}
            rows={2}
            value={description}
            placeholder="왜 고쳤는지 적어 두면 나중에 읽는 사람이 알기 쉬워요"
            onChange={(event: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>): void => setDescription(event.target.value)}
          />
        </div>
        <p id={`${formId}-preview`} className={styles.note}>
          <code className={styles.preview}>{makeCommitMessage(type, title === "" ? "제목" : title, "")}</code>{" "}
          {isDefault ? (
            <>
              커밋을 기본 코드(<code className={baseStyles.data}>{branch}</code>)에 올려요.
            </>
          ) : (
            <>
              커밋을 이 이슈의 작업 브랜치 <code className={baseStyles.data}>{branch}</code> 에 올려요.
            </>
          )}
        </p>
        {isDefault ? (
          <p className={styles.blocked}>
            <strong>테스트와 리뷰 없이 바로 반영돼요.</strong> 검사를 거치려면 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡겨 주세요.
          </p>
        ) : (
          <></>
        )}
        {blockedReason !== null ? (
          <p className={styles.blocked} role="status">
            {blockedReason}
          </p>
        ) : (
          <></>
        )}
        <div className={styles.submit}>
          {/* disabled 로 막으면 키보드 포커스가 문서 맨 위로 떨어져서 aria-disabled 로만 알린다 */}
          <Button type="submit" data-variant="primary" disabled={!canSubmit} aria-disabled={commit.isPending}>
            {commit.isPending ? "올리는 중…" : `커밋 올리기 (파일 ${fileCount}개)`}
          </Button>
        </div>
        {commit.error !== null ? <QueryErrorNotice error={commit.error} /> : <></>}
        {commit.error instanceof BranchRefusedError ? <RefusedNotice reason={commit.error.reason} isDefault={isDefault} /> : <></>}
        {isNoAccess(commit.error) ? (
          <p className={styles.blocked} role="status">
            커밋을 올리려면 토큰에 이 저장소의 코드를 쓸 권한(Contents: Read and write)이 있어야 해요. 토큰을 바꾼 뒤 다시 올려 주세요. 내 수정은 그대로 남아 있어요.
          </p>
        ) : (
          <></>
        )}
      </form>
      {isConfirming ? (
        <ConfirmDialog title="기본 코드에 바로 올릴까요?" confirmLabel="바로 올리기" isPending={false} onClose={(): void => setIsConfirming(false)} onConfirm={confirmUpload}>
          <p>
            고친 파일 <span className={baseStyles.data}>{fileCount}</span>개를 기본 코드(
            <code className={baseStyles.data}>{branch}</code>)에 올려요. 테스트와 리뷰 없이 바로 반영되고, 올린 뒤에는 여기서 되돌릴 수 없어요.
          </p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}

function RefusedNotice({ reason, isDefault }: { reason: string; isDefault: boolean }): JSX.Element {
  return (
    <p className={styles.blocked} role="status">
      이 코드에 바로 올리지 못하게 막아 둔 규칙(브랜치 보호)이 있을 수 있어요. 자동화 파일(.github/workflows)을 고쳤다면 토큰에 그 권한이 없어서일 수도 있어요.
      {reason !== "" ? (
        <>
          {" "}
          GitHub 이 알려 준 이유: <span className={baseStyles.data}>{reason}</span>
        </>
      ) : (
        <></>
      )}{" "}
      {isDefault ? (
        <>
          이럴 때는 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡기면, 검사를 거친 뒤 반영할 수 있어요.
        </>
      ) : (
        "GitHub 의 저장소 설정에서 이 브랜치의 규칙을 확인해 주세요."
      )}
    </p>
  );
}
