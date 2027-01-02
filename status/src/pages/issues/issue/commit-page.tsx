import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type Ref, type RefObject, useEffect, useRef, useState, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { TimeText } from "@/components/ui/time-text";
import styles from "@/features/dashboard/components/commit-page.module.css";
import { findTaskNumberText, getBodyWithoutTask, getCommitsAround, getCommitSubject, getCommitTypeLabel, isBigCommit, type CommitNeighbors } from "@/features/dashboard/utils/commits";
import { commitFilesOptions } from "@/lib/github/issue";
import { CommitCounts, CommitFileCard } from "@/pages/issues/issue/commit-file-card";
import type { Commit } from "@/types/github";
import type { ChangedFile, IssueDetail } from "@/types/shared";
import type { LineRange } from "@/utils/line-range";

// GitHub 은 커밋 하나의 파일을 300개까지만 돌려준다
const GITHUB_FILES_MAX: number = 300;

export function CommitPage({ detail, commit }: { detail: IssueDetail; commit: Commit }): JSX.Element {
  const { sha }: Commit = commit;
  const articleRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const titleRef: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);
  const shownShaRef: RefObject<string> = useRef(sha);

  useEffect((): void => {
    if (shownShaRef.current === sha) {
      return;
    }
    shownShaRef.current = sha;
    articleRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [sha]);

  const issueNumber: number = detail.issue.number;
  const body: string = getBodyWithoutTask(commit.commit.message);
  const neighbors: CommitNeighbors = getCommitsAround(detail.commits, sha);
  return (
    <article ref={articleRef} className={styles.commit} aria-labelledby="commit-page-title">
      <CommitHeader commit={commit} order={detail.commits.indexOf(commit) + 1} titleRef={titleRef} />
      {body !== "" ? <p className={styles.body}>{body}</p> : <></>}
      <ChangedFiles detail={detail} commit={commit} />
      <nav className={styles.neighbors} aria-label="이전 커밋과 다음 커밋">
        {neighbors.previous !== undefined ? <NeighborLink issueNumber={issueNumber} commit={neighbors.previous} label="← 이전 커밋" /> : <span />}
        {neighbors.next !== undefined ? <NeighborLink issueNumber={issueNumber} commit={neighbors.next} label="다음 커밋 →" /> : <span />}
      </nav>
    </article>
  );
}

interface CommitHeaderProps {
  commit: Commit;
  order: number;
  titleRef: Ref<HTMLHeadingElement>;
}

function CommitHeader({ commit, order, titleRef }: CommitHeaderProps): JSX.Element {
  const { data: files }: UseQueryResult<ChangedFile[], Error> = useQuery(commitFilesOptions(commit.sha));
  const subject: string = getCommitSubject(commit);
  const taskNumberText: string = findTaskNumberText(commit.commit.message);
  const shortSha: string = commit.sha.slice(0, 7);
  return (
    <header className={styles.head}>
      <p className={styles.kicker}>
        <span className={styles.type}>{getCommitTypeLabel(subject)}</span>
        <span>
          <span className="data">{order}</span>번째 커밋
        </span>
      </p>
      <h3 ref={titleRef} id="commit-page-title" className="data" tabIndex={-1}>
        {subject}
      </h3>
      <p className={styles.meta}>
        <a className={styles.sha} href={commit.html_url} aria-label={`GitHub 에서 커밋 ${shortSha} 보기`}>
          <code>{shortSha}</code>
        </a>
        {taskNumberText !== "" ? (
          <span>
            할 일 <span className="data">{taskNumberText}</span>
          </span>
        ) : (
          <></>
        )}
        {files !== undefined ? <FileCounts files={files} /> : <></>}
        <TimeText className="data" time={commit.commit.committer.date} />
      </p>
      {files !== undefined ? <SizeNotices files={files} /> : <></>}
    </header>
  );
}

function FileCounts({ files }: { files: ChangedFile[] }): JSX.Element {
  return (
    <>
      <span>
        파일 <span className="data">{files.length}</span>개
      </span>
      <CommitCounts additions={sumNumbers(files.map((file: ChangedFile): number => file.additions))} deletions={sumNumbers(files.map((file: ChangedFile): number => file.deletions))} />
    </>
  );
}

function SizeNotices({ files }: { files: ChangedFile[] }): JSX.Element {
  return (
    <>
      {isBigCommit(files) ? (
        <p className={styles.big} role="note">
          변경이 커요. 할 일을 더 잘게 나눠야 해요.
        </p>
      ) : (
        <></>
      )}
      {files.length === GITHUB_FILES_MAX ? (
        <p className={styles.partial} role="note">
          파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.
        </p>
      ) : (
        <></>
      )}
    </>
  );
}

function sumNumbers(numbers: readonly number[]): number {
  return numbers.reduce((total: number, number: number): number => total + number, 0);
}

interface PickedLines {
  sha: string;
  filename: string;
  range: LineRange;
}

function ChangedFiles({ detail, commit }: { detail: IssueDetail; commit: Commit }): JSX.Element {
  const { sha }: Commit = commit;
  const filesQuery: UseQueryResult<ChangedFile[], Error> = useQuery(commitFilesOptions(sha));
  const [pickedLines, setPickedLines] = useState<PickedLines | null>(null);
  if (filesQuery.isPending) {
    return <QueryLoading />;
  }
  if (filesQuery.isLoadingError) {
    return <QueryErrorNotice error={filesQuery.error} />;
  }
  if (filesQuery.data.length === 0) {
    return <p className={styles.noPatch}>바뀐 파일이 없어요.</p>;
  }

  function findPickedRange(filename: string): LineRange | null {
    if (pickedLines === null || pickedLines.sha !== sha || pickedLines.filename !== filename) {
      return null;
    }
    return pickedLines.range;
  }

  return (
    <>
      <RequestGuide isIssueOpen={detail.issue.state === "open"} />
      {filesQuery.data.map(
        (file: ChangedFile): JSX.Element => (
          <CommitFileCard
            key={file.filename}
            detail={detail}
            commit={commit}
            file={file}
            range={findPickedRange(file.filename)}
            onPick={(range: LineRange): void => setPickedLines({ sha, filename: file.filename, range })}
            onClear={(): void => setPickedLines(null)}
          />
        ),
      )}
    </>
  );
}

function RequestGuide({ isIssueOpen }: { isIssueOpen: boolean }): JSX.Element {
  if (!isIssueOpen) {
    return (
      <p className={styles.howTo}>
        닫힌 이슈라 고쳐 달라고 요청할 수 없어요. <Link to="/issues/new">새 이슈 맡기기</Link>
      </p>
    );
  }
  return (
    <p className={styles.howTo}>
      고칠 줄의 <strong>번호</strong>를 누르면 Claude 에게 고쳐 달라고 요청할 수 있어요.
      <span className="sr-only"> 키보드로는 위아래 화살표 키로 줄을 옮기고 Enter 로 골라요.</span> 지운 줄은 고를 수 없어요.
    </p>
  );
}

interface NeighborLinkProps {
  issueNumber: number;
  commit: Commit;
  label: string;
}

function NeighborLink({ issueNumber, commit, label }: NeighborLinkProps): JSX.Element {
  return (
    <Link to={`/issues/${issueNumber}/commits/${commit.sha}`}>
      <span className={styles.neighborLabel}>{label}</span>
      <span className="data">{getCommitSubject(commit)}</span>
    </Link>
  );
}
