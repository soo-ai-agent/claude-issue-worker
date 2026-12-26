import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import type { DiffRow, LineDiff } from "@/features/editor/utils/line-diff";
import codeStyles from "@/components/ui/selectable-code.module.css";
import styles from "./draft-diff.module.css";

interface DraftDiffProps {
  readonly path: string;
  // 지금 커밋의 글과 내가 고친 글의 차이
  readonly diff: LineDiff;
}

/**
 * 커밋하기 전에 원본과 내가 고친 글의 차이를 보여 줍니다. 「커밋」 탭의 바뀐 줄과 같은 모양이에요:
 * 줄 머리의 +, - 글자가 남아 색 없이도 읽혀요. 코드는 글로만 그려요.
 */
export function DraftDiff({path, diff}: DraftDiffProps): JSX.Element {
  if (diff.rows.length === 0) {
    return <div className={styles.blank}><EmptyState compact title="아직 바뀐 곳이 없어요." description="「코드」에서 고치면 여기에 보여요." /></div>;
  }
  return (
    <>
      <p className={styles.summary}>
        더한 줄 <span className={styles.added}>+{diff.added}</span> · 뺀 줄 <span className={styles.removed}>−{diff.removed}</span>
      </p>
      {/* 두 CSS 모듈의 클래스를 함께 건다. 코드 줄 모양은 커밋 화면과 같고 여백만 이 칸의 것이다 */}
      <div className={`${codeStyles.code} ${styles.code}`} role="group" aria-label={`${path} 에서 내가 바꾼 줄`}>
        {/* 뺀 줄은 번호가 없어 줄마다의 id 가 없다. 줄은 상태가 없는 글이라 자리(index)를 key 로 쓴다 */}
        {diff.rows.map((row: DiffRow, index: number): JSX.Element => (
          <div key={index} className={codeStyles.row} data-diff={row.kind}>
            <span className={codeStyles.number}>{row.line}</span>
            <span className={codeStyles.text}>{row.text}</span>
          </div>
        ))}
      </div>
    </>
  );
}
