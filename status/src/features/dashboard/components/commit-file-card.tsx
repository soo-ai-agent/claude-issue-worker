import type { JSX } from "react";
import { Link } from "react-router-dom";

import { branchOfIssue } from "@/config/dashboard";
import { filesPath } from "@/config/paths";
import { CommitCounts } from "@/features/dashboard/components/commit-counts";
import { CommitFilePatch, type CommitFilePatchProps } from "@/features/dashboard/components/commit-file-patch";
import { hasNoChangedLines } from "@/features/dashboard/utils/commits";
import styles from "@/features/dashboard/components/commit-page.module.css";

// GitHub 이 알려 주는 파일 상태 가운데 따로 알릴 것만. 고친 파일(modified)은 표시하지 않는다
const FILE_STATUS_TEXT: Record<string, string> = { added: "새 파일", removed: "지움", renamed: "이름 바꿈" };

/** 커밋에서 바뀐 파일 하나의 카드입니다. 머리에 파일 이름과 줄 수, 아래에 바뀐 줄을 둡니다. */
export function CommitFileCard({ detail, commit, file, range, onRangeChange }: CommitFilePatchProps): JSX.Element {
  const status: string | undefined = FILE_STATUS_TEXT[file.status];
  return (
    <section className={styles.file} aria-label={file.filename}>
      <header>
        <h4>
          {file.previous_filename === undefined ? null : <><code>{file.previous_filename}</code> → </>}
          <code>{file.filename}</code>
        </h4>
        {status === undefined ? null : <span className={styles.status}>{status}</span>}
        {/* 바뀐 줄이 없는 파일에 +0 −0 은 뜻이 없다 */}
        {hasNoChangedLines(file) ? null : <CommitCounts additions={file.additions} deletions={file.deletions} />}
        {/* 지운 파일은 지금 코드에 없어 열 수 없다 */}
        {file.status === "removed" ? null : (
          <Link
            className={styles.whole}
            to={filesPath(branchOfIssue(detail.issue.number), { path: file.filename })}
            aria-label={`${file.filename} 파일 전체 보기`}
          >
            파일 전체 보기
          </Link>
        )}
      </header>
      <CommitFilePatch detail={detail} commit={commit} file={file} range={range} onRangeChange={onRangeChange} />
    </section>
  );
}
