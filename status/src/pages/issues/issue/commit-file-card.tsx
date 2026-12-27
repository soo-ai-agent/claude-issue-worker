// 커밋이 바꾼 파일 하나. 파일 이름과 바뀐 줄 수, 바뀐 코드를 보여 준다
import { Link } from "react-router-dom";

import { getIssueBranch } from "@/config/dashboard";
import { getFilesPath } from "@/config/paths";
import styles from "@/features/dashboard/components/commit-page.module.css";
import { readPatchRows } from "@/features/dashboard/utils/code-rows";
import { hasNoChangedLines } from "@/features/dashboard/utils/commits";
import { SelectableCode } from "@/pages/issues/issue/selectable-code";
import type { Commit, CommitFile } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import type { LineRange } from "@/utils/line-range";

const FILE_STATUS_TEXT: Record<string, string> = {
  added: "새 파일",
  removed: "지움",
  renamed: "이름 바꿈",
};

interface CommitFileProps {
  detail: IssueDetail;
  commit: Commit;
  file: CommitFile;
  // 이 파일에서 고른 줄. 고르지 않았으면 null
  range: LineRange | null;
  onRangeChange: (range: LineRange | null) => void;
}

export function CommitFileCard({ detail, commit, file, range, onRangeChange }: CommitFileProps) {
  const statusText = FILE_STATUS_TEXT[file.status];
  const wholeFilePath = getFilesPath(getIssueBranch(detail.issue.number), { path: file.filename });
  return (
    <section className={styles.file} aria-label={file.filename}>
      <header>
        <h4>
          {file.previous_filename !== undefined && (
            <>
              <code>{file.previous_filename}</code> →{" "}
            </>
          )}
          <code>{file.filename}</code>
        </h4>
        {statusText !== undefined && <span className={styles.status}>{statusText}</span>}
        {!hasNoChangedLines(file) && (
          <CommitCounts additions={file.additions} deletions={file.deletions} />
        )}
        {file.status !== "removed" && (
          <Link
            className={styles.whole}
            to={wholeFilePath}
            aria-label={`${file.filename} 파일 전체 보기`}
          >
            파일 전체 보기
          </Link>
        )}
      </header>
      <ChangedCode
        detail={detail}
        commit={commit}
        file={file}
        range={range}
        onRangeChange={onRangeChange}
      />
    </section>
  );
}

function ChangedCode({ detail, commit, file, range, onRangeChange }: CommitFileProps) {
  if (hasNoChangedLines(file)) {
    return (
      <p className={styles.noPatch}>
        {file.status === "renamed" ? "이름만 바꿨어요. 내용은 그대로예요." : "바뀐 줄이 없어요."}
      </p>
    );
  }
  if (file.patch === undefined) {
    return (
      <p className={styles.noPatch}>
        내용을 보여 줄 수 없어요. 글이 아닌 파일이거나 변경이 너무 커요.{" "}
        <a href={commit.html_url} aria-label={`${file.filename} GitHub 에서 보기`}>
          GitHub 에서 보기
        </a>
      </p>
    );
  }
  return (
    <SelectableCode
      detail={detail}
      path={file.filename}
      codeVersion={commit.sha.slice(0, 7)}
      rows={readPatchRows(file.patch)}
      label={`${file.filename} 바뀐 줄`}
      range={range}
      onRangeChange={onRangeChange}
    />
  );
}

export function CommitCounts({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className={styles.counts}>
      <span className={styles.added} aria-label={`${additions}줄 더함`}>
        +{additions}
      </span>
      <span className={styles.deleted} aria-label={`${deletions}줄 뺌`}>
        −{deletions}
      </span>
    </span>
  );
}
