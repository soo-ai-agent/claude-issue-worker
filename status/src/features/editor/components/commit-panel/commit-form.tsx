// 커밋의 종류, 제목, 설명을 적어 고친 파일을 올리는 칸
import { type Dispatch, type FormEvent, type SetStateAction, useId, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { COMMIT_TYPES } from "@/config/engine";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { BranchRefusedError } from "@/features/editor/api/commit";
import styles from "@/features/editor/components/commit-panel.module.css";
import { useCommitFiles } from "@/features/editor/hooks/use-commit-files";
import {
  type DraftSet,
  makeCommitMessage,
  removeUploadedDrafts,
} from "@/features/editor/utils/drafts";
import { isNoAccess } from "@/lib/error-message";
import type { TreeEntry } from "@/types/shared";

const TITLE_MAX = 72;

interface CommitFormProps {
  branch: string;
  issueNumber: number | null;
  codeRef: string;
  entries: TreeEntry[];
  drafts: DraftSet;
  setDrafts: Dispatch<SetStateAction<DraftSet>>;
  // 지금 올릴 수 없는 까닭. 올릴 수 있으면 null 이다
  blockedReason: string | null;
  onCommitted: (sha: string) => void;
}

export function CommitForm({
  branch,
  issueNumber,
  codeRef,
  entries,
  drafts,
  setDrafts,
  blockedReason,
  onCommitted,
}: CommitFormProps) {
  const commit = useCommitFiles(branch, issueNumber);
  const [type, setType] = useState("fix");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const formId = useId();
  const isDefault = issueNumber === null;
  const fileCount = Object.keys(drafts.files).length;
  const canSubmit = blockedReason === null && title.trim() !== "";

  function submit(event: FormEvent<HTMLFormElement>) {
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

  function confirmUpload() {
    setIsConfirming(false);
    upload();
  }

  function upload() {
    // 확인 창을 띄워 둔 사이에 올릴 수 없게 됐을 수 있다
    if (blockedReason !== null || commit.isPending) {
      return;
    }
    const message = makeCommitMessage(type, title, description);
    const request = { baseSha: codeRef, message, drafts: drafts.files, entries };
    commit.mutate(request, {
      onSuccess: (sha) => {
        setDrafts((set) => ({ ...removeUploadedDrafts(set, request.drafts), committed: sha }));
        setTitle("");
        setDescription("");
        onCommitted(sha);
      },
    });
  }

  return (
    <>
      <form className={styles.form} onSubmit={submit}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={`${formId}-type`}>커밋 종류</label>
            <select
              id={`${formId}-type`}
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {COMMIT_TYPES.map(([name, label]) => (
                <option key={name} value={name}>
                  {label} ({name})
                </option>
              ))}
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
              onChange={(event) => setTitle(event.target.value)}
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
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <p id={`${formId}-preview`} className={styles.note}>
          <code className={styles.preview}>
            {makeCommitMessage(type, title === "" ? "제목" : title, "")}
          </code>{" "}
          {isDefault ? (
            <>
              커밋을 기본 코드(<code className="data">{branch}</code>)에 올려요.
            </>
          ) : (
            <>
              커밋을 이 이슈의 작업 브랜치 <code className="data">{branch}</code> 에 올려요.
            </>
          )}
        </p>
        {isDefault && (
          <p className={styles.blocked}>
            <strong>테스트와 리뷰 없이 바로 반영돼요.</strong> 검사를 거치려면{" "}
            <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡겨 주세요.
          </p>
        )}
        {blockedReason !== null && (
          <p className={styles.blocked} role="status">
            {blockedReason}
          </p>
        )}
        <div className={styles.submit}>
          {/* disabled 로 막으면 키보드 포커스가 문서 맨 위로 떨어져서 aria-disabled 로만 알린다 */}
          <Button
            type="submit"
            data-variant="primary"
            disabled={!canSubmit}
            aria-disabled={commit.isPending}
          >
            {commit.isPending ? "올리는 중…" : `커밋 올리기 (파일 ${fileCount}개)`}
          </Button>
        </div>
        {commit.error !== null && <QueryErrorNotice error={commit.error} />}
        {commit.error instanceof BranchRefusedError && (
          <RefusedNotice reason={commit.error.reason} isDefault={isDefault} />
        )}
        {isNoAccess(commit.error) && (
          <p className={styles.blocked} role="status">
            커밋을 올리려면 토큰에 이 저장소의 코드를 쓸 권한(Contents: Read and write)이 있어야
            해요. 토큰을 바꾼 뒤 다시 올려 주세요. 내 수정은 그대로 남아 있어요.
          </p>
        )}
      </form>
      {isConfirming && (
        <ConfirmDialog
          title="기본 코드에 바로 올릴까요?"
          confirmLabel="바로 올리기"
          isPending={false}
          onClose={() => setIsConfirming(false)}
          onConfirm={confirmUpload}
        >
          <p>
            고친 파일 <span className="data">{fileCount}</span>개를 기본 코드(
            <code className="data">{branch}</code>)에 올려요. 테스트와 리뷰 없이 바로 반영되고, 올린
            뒤에는 여기서 되돌릴 수 없어요.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

// GitHub 이 올리기를 거절했을 때 짐작되는 까닭과 다음에 할 일
function RefusedNotice({ reason, isDefault }: { reason: string; isDefault: boolean }) {
  return (
    <p className={styles.blocked} role="status">
      이 코드에 바로 올리지 못하게 막아 둔 규칙(브랜치 보호)이 있을 수 있어요. 자동화
      파일(.github/workflows)을 고쳤다면 토큰에 그 권한이 없어서일 수도 있어요.
      {reason !== "" && (
        <>
          {" "}
          GitHub 이 알려 준 이유: <span className="data">{reason}</span>
        </>
      )}{" "}
      {isDefault ? (
        <>
          이럴 때는 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡기면, 검사를 거친
          뒤 반영할 수 있어요.
        </>
      ) : (
        "GitHub 의 저장소 설정에서 이 브랜치의 규칙을 확인해 주세요."
      )}
    </p>
  );
}
