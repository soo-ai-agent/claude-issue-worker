import { getFileStatusLabel, makePatchLines } from "@/features/workspace/utils/patch";
import type { ChangedFile } from "@/types/changed-file";
import styles from "./workspace-changes.module.css";

export function PatchView({ file }: { file: ChangedFile }) {
  return (
    <details className={styles.file} open>
      <summary className={styles.fileHead}>
        <span className={styles.kind} data-status={file.status}>
          {getFileStatusLabel(file.status)}
        </span>
        <span className={styles.name}>{file.filename}</span>
        <span className={styles.add} aria-label={`${file.additions}줄 더함`}>
          +{file.additions}
        </span>
        <span className={styles.remove} aria-label={`${file.deletions}줄 뺌`}>
          −{file.deletions}
        </span>
      </summary>
      {file.patch === undefined ? (
        <p className={styles.noPatch}>
          글이 아닌 파일이거나 바뀐 양이 너무 커서 내용을 보여 줄 수 없어요.
        </p>
      ) : (
        <pre className={styles.patch}>
          {makePatchLines(file.patch).map((line) => (
            <span key={line.id} className={styles.line} data-kind={line.kind}>
              {line.text}
              {"\n"}
            </span>
          ))}
        </pre>
      )}
    </details>
  );
}
