import { useId } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { COMMIT_TYPES } from "@/config/engine";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { RefusedNotice } from "@/features/editor/components/commit-panel/refused-notice";
import type { CommitForm } from "@/features/editor/hooks/use-commit-panel";
import { COMMIT_TITLE_MAX, makeCommitMessage } from "@/features/editor/utils/drafts";
import styles from "@/features/editor/components/commit-panel.module.css";

interface CommitFormViewProps {
  form: CommitForm;
  fileCount: number;
  branch: string;
  isDefault: boolean;
}

export function CommitFormView({ form, fileCount, branch, isDefault }: CommitFormViewProps) {
  const formId = useId();
  return (
    <form className={styles.form} onSubmit={form.submit}>
      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={`${formId}-type`}>커밋 종류</label>
          <select
            id={`${formId}-type`}
            value={form.type}
            onChange={(event) => form.changeType(event.target.value)}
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
            maxLength={COMMIT_TITLE_MAX}
            value={form.title}
            placeholder="예: 빈 장바구니 안내 문구 고침"
            aria-describedby={`${formId}-preview`}
            onChange={(event) => form.changeTitle(event.target.value)}
          />
        </div>
      </div>
      <div className={styles.field}>
        <label htmlFor={`${formId}-body`}>설명 (선택)</label>
        <textarea
          id={`${formId}-body`}
          rows={2}
          value={form.description}
          placeholder="왜 고쳤는지 적어 두면 나중에 읽는 사람이 알기 쉬워요"
          onChange={(event) => form.changeDescription(event.target.value)}
        />
      </div>
      <p id={`${formId}-preview`} className={styles.note}>
        <code className={styles.preview}>
          {makeCommitMessage(form.type, form.title === "" ? "제목" : form.title, "")}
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
      {form.blockedReason === null ? null : (
        <p className={styles.blocked} role="status">
          {form.blockedReason}
        </p>
      )}
      <div className={styles.submit}>
        {/* disabled 로 막으면 키보드 포커스가 문서 맨 위로 떨어져서 aria-disabled 로만 알린다 */}
        <Button
          type="submit"
          data-variant="primary"
          disabled={!form.canSubmit}
          aria-disabled={form.isPending}
        >
          {form.isPending ? "올리는 중…" : `커밋 올리기 (파일 ${fileCount}개)`}
        </Button>
      </div>
      {form.error === null ? null : <QueryErrorNotice error={form.error} />}
      {form.refusedReason === null ? null : (
        <RefusedNotice reason={form.refusedReason} isDefault={isDefault} />
      )}
      {form.hasNoWriteAccess && (
        <p className={styles.blocked} role="status">
          커밋을 올리려면 토큰에 이 저장소의 코드를 쓸 권한(Contents: Read and write)이 있어야 해요.
          토큰을 바꾼 뒤 다시 올려 주세요. 내 수정은 그대로 남아 있어요.
        </p>
      )}
    </form>
  );
}
