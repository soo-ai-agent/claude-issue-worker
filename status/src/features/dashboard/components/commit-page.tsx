import { type JSX, type RefObject, useEffect, useRef, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { CodeRequestGuide } from "@/features/dashboard/components/code-request-guide";
import { CommitCounts } from "@/features/dashboard/components/commit-counts";
import { CommitFileCard } from "@/features/dashboard/components/commit-file-card";
import { CommitNeighborLink } from "@/features/dashboard/components/commit-neighbor-link";
import { type CommitPageView, useCommitPage } from "@/features/dashboard/hooks/use-commit-page";
import type { PickedLines } from "@/features/dashboard/types/picked-lines";
import type { CommitFile } from "@/types/github/commit-file";
import type { LineRange } from "@/utils/line-range";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./commit-page.module.css";

const GITHUB_FILES_MAX: number = 300;

export function CommitPage({ issueNumber, sha }: { readonly issueNumber: number; readonly sha: string }): JSX.Element {
  const view: CommitPageView = useCommitPage(issueNumber, sha);
  const [pickedLines, setPickedLines] = useState<PickedLines | null>(null);
  const articleRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const titleRef: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);
  const shownShaRef: RefObject<string> = useRef<string>(sha);

  useEffect((): void => {
    if (shownShaRef.current === sha) {
      return;
    }
    shownShaRef.current = sha;
    articleRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [sha]);

  function changeRange(filename: string, range: LineRange | null): void {
    setPickedLines(range === null ? null : { sha: sha, filename: filename, range: range });
  }

  if (view.status === "pending") {
    return <></>;
  }
  const time: string = view.commit.commit.committer.date;
  return (
    <article ref={articleRef} className={styles.commit} aria-labelledby="commit-page-title">
      <header className={styles.head}>
        <p className={styles.kicker}>
          <span className={styles.type}>{view.typeLabel}</span>
          <span><span className="data">{view.order}</span>번째 커밋</span>
        </p>
        <h3 ref={titleRef} id="commit-page-title" className="data" tabIndex={-1}>{view.subject}</h3>
        <p className={styles.meta}>
          <a className={styles.sha} href={view.commit.html_url} aria-label={`GitHub 에서 커밋 ${sha.slice(0, 7)} 보기`}>
            <code>{sha.slice(0, 7)}</code>
          </a>
          {view.task === null ? null : <span>할 일 <span className="data">{view.task}</span></span>}
          {view.changes.files === null ? null : (
            <>
              <span>파일 <span className="data">{view.changes.files.length}</span>개</span>
              <CommitCounts additions={view.changes.additions} deletions={view.changes.deletions} />
            </>
          )}
          <time className="data" dateTime={time} title={getFullTimeText(time)}>{getShortTimeText(time)}</time>
        </p>
        {view.changes.isBig
          ? <p className={styles.big} role="note">변경이 커요. 할 일을 더 잘게 나눠야 해요.</p>
          : null}
        {view.changes.files?.length === GITHUB_FILES_MAX
          ? <p className={styles.partial} role="note">파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.</p>
          : null}
      </header>
      {view.body === "" ? null : <p className={styles.body}>{view.body}</p>}
      {view.changes.isPending ? <QueryLoading /> : null}
      {view.changes.error === null ? null : <QueryErrorNotice error={view.changes.error} />}
      {view.changes.files?.length === 0 ? <p className={styles.noPatch}>바뀐 파일이 없어요.</p> : null}
      {view.changes.files === null || view.changes.files.length === 0
        ? null
        : (
          <p className={styles.howTo}>
            <CodeRequestGuide issue={view.detail.issue} />
            {view.detail.issue.state === "open" ? " 지운 줄은 고를 수 없어요." : null}
          </p>
        )}
      {view.changes.files?.map((file: CommitFile): JSX.Element => (
        <CommitFileCard
          key={file.filename}
          detail={view.detail}
          commit={view.commit}
          file={file}
          range={pickedLines?.sha === sha && pickedLines.filename === file.filename ? pickedLines.range : null}
          onRangeChange={changeRange}
        />
      ))}
      <nav className={styles.neighbors} aria-label="이전 커밋과 다음 커밋">
        <CommitNeighborLink issueNumber={issueNumber} neighbor={view.previous} label="← 이전 커밋" />
        <CommitNeighborLink issueNumber={issueNumber} neighbor={view.next} label="다음 커밋 →" />
      </nav>
    </article>
  );
}
