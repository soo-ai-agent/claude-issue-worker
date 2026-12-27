import type { RefObject } from "react";

import { CommitCounts } from "@/features/dashboard/components/commit-counts";
import type { LoadedCommitView } from "@/features/dashboard/hooks/use-commit-page";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/commit-page.module.css";

const GITHUB_FILES_MAX = 300;

export interface CommitPageHeaderProps {
  view: LoadedCommitView;
  titleRef: RefObject<HTMLHeadingElement | null>;
}

export function CommitPageHeader({ view, titleRef }: CommitPageHeaderProps) {
  const shortSha = view.commit.sha.slice(0, 7);
  const time = view.commit.commit.committer.date;
  return (
    <header className={styles.head}>
      <p className={styles.kicker}>
        <span className={styles.type}>{view.typeLabel}</span>
        <span>
          <span className="data">{view.order}</span>번째 커밋
        </span>
      </p>
      <h3 ref={titleRef} id="commit-page-title" className="data" tabIndex={-1}>
        {view.subject}
      </h3>
      <p className={styles.meta}>
        <a
          className={styles.sha}
          href={view.commit.html_url}
          aria-label={`GitHub 에서 커밋 ${shortSha} 보기`}
        >
          <code>{shortSha}</code>
        </a>
        {view.task === null ? null : (
          <span>
            할 일 <span className="data">{view.task}</span>
          </span>
        )}
        {view.changes.files === null ? null : (
          <>
            <span>
              파일 <span className="data">{view.changes.files.length}</span>개
            </span>
            <CommitCounts additions={view.changes.additions} deletions={view.changes.deletions} />
          </>
        )}
        <time className="data" dateTime={time} title={getFullTimeText(time)}>
          {getShortTimeText(time)}
        </time>
      </p>
      {view.changes.isBig ? (
        <p className={styles.big} role="note">
          변경이 커요. 할 일을 더 잘게 나눠야 해요.
        </p>
      ) : null}
      {view.changes.files?.length === GITHUB_FILES_MAX ? (
        <p className={styles.partial} role="note">
          파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.
        </p>
      ) : null}
    </header>
  );
}
