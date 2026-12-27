import { useEffect, useRef, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { CodeRequestGuide } from "@/features/dashboard/components/code-request-guide";
import { CommitFileCard } from "@/features/dashboard/components/commit-file-card";
import { CommitNeighborLink } from "@/features/dashboard/components/commit-neighbor-link";
import { CommitPageHeader } from "@/features/dashboard/components/commit-page-header";
import { useCommitPage } from "@/features/dashboard/hooks/use-commit-page";
import styles from "./commit-page.module.css";
import type { LineRange } from "@/utils/line-range";

export interface PickedLines {
  sha: string;
  filename: string;
  range: LineRange;
}

export function CommitPage({ issueNumber, sha }: { issueNumber: number; sha: string }) {
  const view = useCommitPage(issueNumber, sha);
  const [pickedLines, setPickedLines] = useState<PickedLines | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownShaRef = useRef(sha);

  useEffect(() => {
    if (shownShaRef.current === sha) {
      return;
    }
    shownShaRef.current = sha;
    articleRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [sha]);

  function changeRange(filename: string, range: LineRange | null) {
    setPickedLines(range === null ? null : { sha, filename, range });
  }

  if (view.status === "pending") {
    return null;
  }
  const hasFiles = view.changes.files !== null && view.changes.files.length > 0;
  return (
    <article ref={articleRef} className={styles.commit} aria-labelledby="commit-page-title">
      <CommitPageHeader view={view} titleRef={titleRef} />
      {view.body === "" ? null : <p className={styles.body}>{view.body}</p>}
      {view.changes.isPending ? <QueryLoading /> : null}
      {view.changes.error === null ? null : <QueryErrorNotice error={view.changes.error} />}
      {view.changes.files?.length === 0 ? (
        <p className={styles.noPatch}>바뀐 파일이 없어요.</p>
      ) : null}
      {hasFiles ? (
        <p className={styles.howTo}>
          <CodeRequestGuide issue={view.detail.issue} />
          {view.detail.issue.state === "open" ? " 지운 줄은 고를 수 없어요." : null}
        </p>
      ) : null}
      {view.changes.files?.map((file) => (
        <CommitFileCard
          key={file.filename}
          detail={view.detail}
          commit={view.commit}
          file={file}
          range={
            pickedLines?.sha === sha && pickedLines.filename === file.filename
              ? pickedLines.range
              : null
          }
          onRangeChange={changeRange}
        />
      ))}
      <nav className={styles.neighbors} aria-label="이전 커밋과 다음 커밋">
        <CommitNeighborLink
          issueNumber={issueNumber}
          neighbor={view.previous}
          label="← 이전 커밋"
        />
        <CommitNeighborLink issueNumber={issueNumber} neighbor={view.next} label="다음 커밋 →" />
      </nav>
    </article>
  );
}
