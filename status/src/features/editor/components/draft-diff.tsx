import type { JSX } from "react";
import codeStyles from "@/components/ui/selectable-code.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { makeLineDiff, type DiffRow, type LineDiff } from "@/features/editor/utils/line-diff";
import styles from "./draft-diff.module.css";

interface DraftDiffProps {
  path: string;
  original: string;
  text: string;
}

export function DraftDiff({ path, original, text }: DraftDiffProps): JSX.Element {
  const diff: LineDiff = makeLineDiff(original, text);
  if (diff.rows.length === 0 && text !== original) {
    return <p className={styles.summary}>파일 끝의 줄바꿈만 바뀌었어요.</p>;
  }
  if (diff.rows.length === 0) {
    return (
      <div className={styles.blank}>
        <EmptyState compact title="아직 바뀐 곳이 없어요." description="「코드」에서 고치면 여기에 보여요." />
      </div>
    );
  }
  return (
    <>
      <p className={styles.summary}>
        더한 줄 <span className={styles.added}>+{diff.added}</span> · 뺀 줄 <span className={styles.removed}>−{diff.removed}</span>
      </p>
      <div className={`${codeStyles.code} ${styles.code}`} role="group" aria-label={`${path} 에서 내가 바꾼 줄`}>
        {diff.rows.map(
          (row: DiffRow, index: number): JSX.Element => (
            <div key={index} className={codeStyles.row} data-diff={row.kind}>
              <span className={codeStyles.number}>{row.lineNumber}</span>
              <span className={codeStyles.text}>{row.text}</span>
            </div>
          ),
        )}
      </div>
    </>
  );
}
