import type { JSX } from "react";

import { SelectableCode } from "@/features/dashboard/components/selectable-code";
import { rowsOfPatch } from "@/features/dashboard/utils/code-request";
import { hasNoChangedLines } from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";
import type { LineRange } from "@/utils/line-range";
import styles from "@/features/dashboard/components/commit-page.module.css";

export interface CommitFilePatchProps {
  readonly detail: IssueDetail;
  readonly commit: Commit;
  readonly file: CommitFile;
  // 이 파일에서 고른 줄. 다른 파일을 골랐거나 고르지 않았으면 null
  readonly range: LineRange | null;
  readonly onRangeChange: (filename: string, range: LineRange | null) => void;
}

/** 파일 하나의 바뀐 줄입니다. 보여 줄 줄이 없으면 그 까닭을 한 줄로 알려요. */
export function CommitFilePatch({ detail, commit, file, range, onRangeChange }: CommitFilePatchProps): JSX.Element {
  function handleRangeChange(nextRange: LineRange | null): void {
    onRangeChange(file.filename, nextRange);
  }

  if (hasNoChangedLines(file)) {
    return <p className={styles.noPatch}>{file.status === "renamed" ? "이름만 바꿨어요. 내용은 그대로예요." : "바뀐 줄이 없어요."}</p>;
  }
  if (file.patch === undefined) {
    return (
      <p className={styles.noPatch}>
        내용을 보여 줄 수 없어요. 글이 아닌 파일이거나 변경이 너무 커요.{" "}
        <a href={commit.html_url} aria-label={`${file.filename} GitHub 에서 보기`}>GitHub 에서 보기</a>
      </p>
    );
  }
  return (
    <SelectableCode
      detail={detail}
      path={file.filename}
      base={commit.sha.slice(0, 7)}
      rows={rowsOfPatch(file.patch)}
      label={`${file.filename} 바뀐 줄`}
      range={range}
      onRangeChange={handleRangeChange}
    />
  );
}
