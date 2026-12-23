import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { type DiffRow, diffLines, type LineDiff } from "@/features/editor/utils/line-diff";
import codeStyles from "@styles/features/dashboard/components/selectable-code.module.css";
import styles from "@styles/features/editor/components/draft-diff.module.css";

interface DraftDiffProps {
  readonly path: string;
  // 지금 커밋의 글과 내가 고친 글. 둘 다 줄 끝은 \n
  readonly original: string;
  readonly draft: string;
}

/**
 * 커밋하기 전에 원본과 내가 고친 글의 차이를 보여 줍니다. 「커밋」 탭의 바뀐 줄과 같은 모양이에요:
 * 줄 머리의 +, - 글자가 남아 색 없이도 읽혀요. 코드는 글로만 그려요.
 */
export function DraftDiff({ path, original, draft }: DraftDiffProps): JSX.Element {
  const diff: LineDiff = diffLines(original, draft);
  if (diff.rows.length === 0) {
    return <div className={styles.blank}><EmptyState compact title="아직 바뀐 곳이 없어요." description="「코드」에서 글을 고치면 원본과 달라진 줄이 여기에 보여요." /></div>;
  }
  return (
    <>
      <p className={styles.summary}>
        아직 올리지 않은 내 수정이에요. 더한 줄 <span className={styles.added}>+{diff.added}</span>,
        뺀 줄 <span className={styles.removed}>−{diff.removed}</span>. 줄 번호는 고친 뒤 기준이에요.
      </p>
      <div className={`${codeStyles.code} ${styles.code}`} role="group" aria-label={`${path} 에서 내가 바꾼 줄`}>
        {diff.rows.map((row: DiffRow, index: number) => (
          <div key={index} className={codeStyles.row} data-diff={row.kind}>
            <span className={codeStyles.number}>{row.line}</span>
            <span className={codeStyles.text}>{row.text}</span>
          </div>
        ))}
      </div>
    </>
  );
}
