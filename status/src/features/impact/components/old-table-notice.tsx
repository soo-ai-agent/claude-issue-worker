import type { JSX } from "react";

import styles from "./impact-section.module.css";

interface OldTableNoticeProps {
  readonly tableSha: string;
  readonly codeRef: string;
  readonly borrowedPr: number | null;
}

export function OldTableNotice({tableSha, codeRef, borrowedPr}: OldTableNoticeProps): JSX.Element {
  if (borrowedPr !== null) {
    return (
      <p className={styles.notice}>
        PR <span className="data">#{borrowedPr}</span> 을 검사할 때 만든 표라 지금 코드와 다를 수 있어요.
      </p>
    );
  }
  if (tableSha === codeRef) {
    return <></>;
  }
  return (
    <p className={styles.notice}>
      커밋 <code className="data">{tableSha.slice(0, 7)}</code> 때 만든 표라 지금 코드와 다를 수 있어요. 테스터가 다시 돌면 새로 만들어요.
    </p>
  );
}
