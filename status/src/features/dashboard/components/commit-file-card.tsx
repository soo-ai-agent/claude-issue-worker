import { Link } from "react-router-dom";

import { getIssueBranch } from "@/config/dashboard";
import { getFilesPath } from "@/config/paths";
import { CommitCounts } from "@/features/dashboard/components/commit-counts";
import {
  CommitFilePatch,
  type CommitFilePatchProps,
} from "@/features/dashboard/components/commit-file-patch";
import { hasNoChangedLines } from "@/features/dashboard/utils/commits";
import styles from "@/features/dashboard/components/commit-page.module.css";

const FILE_STATUS_TEXT: Record<string, string> = {
  added: "새 파일",
  removed: "지움",
  renamed: "이름 바꿈",
};

export function CommitFileCard({
  detail,
  commit,
  file,
  range,
  onRangeChange,
}: CommitFilePatchProps) {
  const status = FILE_STATUS_TEXT[file.status];
  return (
    <section className={styles.file} aria-label={file.filename}>
      <header>
        <h4>
          {file.previous_filename === undefined ? null : (
            <>
              <code>{file.previous_filename}</code> →{" "}
            </>
          )}
          <code>{file.filename}</code>
        </h4>
        {status === undefined ? null : <span className={styles.status}>{status}</span>}
        {hasNoChangedLines(file) ? null : (
          <CommitCounts additions={file.additions} deletions={file.deletions} />
        )}
        {file.status === "removed" ? null : (
          <Link
            className={styles.whole}
            to={getFilesPath(getIssueBranch(detail.issue.number), { path: file.filename })}
            aria-label={`${file.filename} 파일 전체 보기`}
          >
            파일 전체 보기
          </Link>
        )}
      </header>
      <CommitFilePatch
        detail={detail}
        commit={commit}
        file={file}
        range={range}
        onRangeChange={onRangeChange}
      />
    </section>
  );
}
