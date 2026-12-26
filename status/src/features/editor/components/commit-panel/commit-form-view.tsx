import { type ChangeEvent, type JSX, useId } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { COMMIT_TYPES } from "@/config/engine";
import { NEW_ISSUE_PATH } from "@/config/paths";
import type { CommitForm } from "@/features/editor/hooks/use-commit-panel";
import { COMMIT_TITLE_MAX, commitMessageOf } from "@/features/editor/utils/drafts";
import styles from "@/features/editor/components/commit-panel.module.css";

interface CommitFormViewProps {
  readonly form: CommitForm;
  readonly fileCount: number;
  readonly branch: string;
  // 기본 브랜치에 바로 올리는지
  readonly isDefault: boolean;
}

/** 커밋 메시지를 적고 올리는 칸입니다. 올릴 수 없는 까닭과 실패한 까닭도 여기에 그려요. */
export function CommitFormView({form, fileCount, branch, isDefault}: CommitFormViewProps): JSX.Element {
  const formId: string = useId();
  return (
    <form className={styles.form} onSubmit={form.submit}>
      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={`${formId}-type`}>커밋 종류</label>
          <select id={`${formId}-type`} value={form.type} onChange={(event: ChangeEvent<HTMLSelectElement>): void => form.changeType(event.target.value)}>
            {COMMIT_TYPES.map(([name, label]: readonly [string, string]): JSX.Element => <option key={name} value={name}>{label} ({name})</option>)}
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
            onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeTitle(event.target.value)}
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
          onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => form.changeDescription(event.target.value)}
        />
      </div>
      <p id={`${formId}-preview`} className={styles.note}>
        <code className={styles.preview}>{commitMessageOf(form.type, form.title === "" ? "제목" : form.title, "")}</code>{" "}
        {isDefault
          ? <>커밋을 기본 코드(<code className="data">{branch}</code>)에 올려요.</>
          : <>커밋을 이 이슈의 작업 브랜치 <code className="data">{branch}</code> 에 올려요.</>}
      </p>
      {isDefault
        ? (
          <p className={styles.blocked}>
            <strong>테스트와 리뷰 없이 바로 반영돼요.</strong>{" "}
            검사를 거치려면 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡겨 주세요.
          </p>
        )
        : <></>}
      {form.blockedReason === null ? <></> : <p className={styles.blocked} role="status">{form.blockedReason}</p>}
      <div className={styles.submit}>
        {/* 올리는 동안 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어져 문서 맨 위로 간다. aria-disabled 로만 알리고, 거듭 누른 것은 submit 이 버린다 */}
        <Button type="submit" data-variant="primary" disabled={!form.canSubmit} aria-disabled={form.isPending}>
          {form.isPending ? "올리는 중…" : `커밋 올리기 (파일 ${fileCount}개)`}
        </Button>
      </div>
      {form.error === null ? <></> : <QueryErrorNotice error={form.error} />}
      {form.refusedReason === null
        ? <></>
        : (
          <p className={styles.blocked} role="status">
            이 코드에 바로 올리지 못하게 막아 둔 규칙(브랜치 보호)이 있을 수 있어요. 자동화 파일(.github/workflows)을 고쳤다면 토큰에 그 권한이 없어서일 수도 있어요.
            {form.refusedReason === "" ? <></> : <> GitHub 이 알려 준 이유: <span className="data">{form.refusedReason}</span></>}
            {" "}{isDefault
              ? <>이럴 때는 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡기면, 검사를 거친 뒤 반영할 수 있어요.</>
              : "GitHub 의 저장소 설정에서 이 브랜치의 규칙을 확인해 주세요."}
          </p>
        )}
      {form.needsWrite
        ? <p className={styles.blocked} role="status">커밋을 올리려면 토큰에 이 저장소의 코드를 쓸 권한(Contents: Read and write)이 있어야 해요. 토큰을 바꾼 뒤 다시 올려 주세요. 내 수정은 그대로 남아 있어요.</p>
        : <></>}
    </form>
  );
}
