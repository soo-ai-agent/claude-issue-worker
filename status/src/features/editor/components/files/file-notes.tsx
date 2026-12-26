import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NEW_ISSUE_PATH } from "@/config/paths";
import type { FileTextView } from "@/features/editor/hooks/use-file-text";
import { type LineRange, rangeLabel } from "@/utils/line-range";
import styles from "./files.module.css";

interface FileNotesProps {
  readonly view: Extract<FileTextView, { readonly status: "code" }>;
  // 주소가 가리키는 줄
  readonly range: LineRange | null;
  readonly readOnlyReason: string | null;
  // 이슈의 작업 코드를 보고 있는지. 기본 코드면 false
  readonly isIssue: boolean;
}

/** 편집 칸 위의 안내입니다. 고칠 수 없는 까닭, Claude 에게 요청할 수 없는 까닭, 초록 줄의 뜻을 알려요. */
export function FileNotes({view, range, readOnlyReason, isIssue}: FileNotesProps): JSX.Element {
  return (
    <>
      {readOnlyReason === null
        ? <></>
        : (
          <p className={styles.noEdit} role="status">
            <strong>읽기만 할 수 있어요.</strong> {readOnlyReason}
            {isIssue && !view.isOpen ? <> <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link></> : <></>}
          </p>
        )}
      {view.isOpen && !view.isClean
        ? <p className={styles.note}>Claude 에게 요청하려면 먼저 고친 것을 올리거나 되돌려 주세요.</p>
        : <></>}
      {view.isOpen && view.isClean && !view.isSameLines
        ? <p className={styles.note}>이 파일은 줄 번호가 올라가 있는 코드와 달라서, 줄을 골라 Claude 에게 요청할 수 없어요.</p>
        : <></>}
      {view.isClean && range !== null && range.end > view.lineCount
        ? <p className={styles.note} role="status">그 뒤로 코드가 바뀌어 {rangeLabel(range)}을 찾지 못했어요.</p>
        : <></>}
      {view.isSameLines && view.markedLines.size > 0
        ? <p className={styles.note}><span className={styles.legend}>초록 줄</span>은 이 이슈에서 바뀐 줄이에요.</p>
        : <></>}
    </>
  );
}
