import type { JSX } from "react";

import { fileStatusLabel, type PatchLine, patchLinesOf } from "@/features/workspace/utils/patch";
import type { ChangedFile } from "@/types/changed-file";
import styles from "./workspace-changes.module.css";

/** 바뀐 파일 하나의 변경 내용입니다. 접고 펼 수 있어요. */
export function PatchView({file}: { file: ChangedFile }): JSX.Element {
  return (
    <details className={styles.file} open>
      <summary className={styles.fileHead}>
        <span className={styles.kind} data-status={file.status}>{fileStatusLabel(file.status)}</span>
        <span className={styles.name}>{file.filename}</span>
        <span className={styles.add} aria-label={`${file.additions}줄 더함`}>+{file.additions}</span>
        <span className={styles.remove} aria-label={`${file.deletions}줄 뺌`}>−{file.deletions}</span>
      </summary>
      {file.patch === undefined
        ? <p className={styles.noPatch}>글이 아닌 파일이거나 바뀐 양이 너무 커서 내용을 보여 줄 수 없어요.</p>
        : (
          <pre className={styles.patch}>
            {patchLinesOf(file.patch).map((line: PatchLine): JSX.Element => (
              <span key={line.id} className={styles.line} data-kind={line.kind}>{line.text}{"\n"}</span>
            ))}
          </pre>
        )}
    </details>
  );
}
