import { type UseQueryResult } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { TimeText } from "@/components/ui/time-text";
import { getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import styles from "@/features/dashboard/components/commit-page.module.css";
import { findTaskNumberText, getBodyWithoutTask, getCommitsAround, getCommitSubject, getCommitTypeLabel, isBigCommit } from "@/features/dashboard/utils/commits";
import { CommitCounts, CommitFileCard } from "@/pages/issues/issue/commit-file-card";
import type { Commit } from "@/types/github/commit";
import type { ChangedFile } from "@/types/changed-file";
import type { IssueDetail } from "@/types/issue-detail";
import type { LineRange } from "@/utils/line-range";
import baseStyles from "@/components/ui/base.module.css";
import { useGetCommitFiles } from "@/hooks/use-get-commit-files";

// GitHub 은 커밋 하나의 파일을 300개까지만 돌려준다
const GITHUB_FILES_MAX: number = 300;

interface PickedLines {
  sha: string;
  filename: string;
  range: LineRange;
}

export function CommitPage({ detail, commit }: { detail: IssueDetail; commit: Commit }): JSX.Element {
  const { sha }: Commit = commit;
  const filesQuery: UseQueryResult<ChangedFile[], Error> = useGetCommitFiles(sha);
  const files: ChangedFile[] | undefined = filesQuery.data;
  const [pickedLines, setPickedLines] = useState<PickedLines>();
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

  function pickLines(filename: string, range: LineRange | null): void {
    setPickedLines(range === null ? undefined : { sha, filename, range });
  }

  function getPickedLines(filename: string): LineRange | null {
    if (pickedLines?.sha !== sha || pickedLines.filename !== filename) {
      return null;
    }
    return pickedLines.range;
  }

  const issueNumber: number = detail.issue.number;
  const body: string = getBodyWithoutTask(commit.commit.message);
  const neighbors = getCommitsAround(detail.commits, sha);
  return (
    <article ref={articleRef} className={styles.commit} aria-labelledby="commit-page-title">
      <CommitHeader commit={commit} order={detail.commits.indexOf(commit) + 1} files={files} titleRef={titleRef} />
      {body !== "" ? <p className={styles.body}>{body}</p> : <></>}
      {filesQuery.isPending ? <QueryLoading /> : <></>}
      {filesQuery.isError ? <QueryErrorNotice error={filesQuery.error} /> : <></>}
      {files?.length === 0 ? <p className={styles.noPatch}>바뀐 파일이 없어요.</p> : <></>}
      {files !== undefined && files.length > 0 ? <RequestGuide isIssueOpen={detail.issue.state === "open"} /> : <></>}
      {files?.map(
        (file: ChangedFile): JSX.Element => (
          <CommitFileCard
            key={file.filename}
            detail={detail}
            commit={commit}
            file={file}
            range={getPickedLines(file.filename)}
            onRangeChange={(range: LineRange | null): void => pickLines(file.filename, range)}
          />
        ),
      )}
      <nav className={styles.neighbors} aria-label="이전 커밋과 다음 커밋">
        <NeighborLink issueNumber={issueNumber} commit={neighbors.previous} label="← 이전 커밋" />
        <NeighborLink issueNumber={issueNumber} commit={neighbors.next} label="다음 커밋 →" />
      </nav>
    </article>
  );
}

interface CommitHeaderProps {
  commit: Commit;
  order: number;
  files: ChangedFile[] | undefined;
  titleRef: RefObject<HTMLHeadingElement | null>;
}

function CommitHeader({ commit, order, files, titleRef }: CommitHeaderProps): JSX.Element {
  const subject: string = getCommitSubject(commit);
  const taskNumberText: string | null = findTaskNumberText(commit.commit.message);
  const shortSha: string = commit.sha.slice(0, 7);
  return (
    <header className={styles.head}>
      <p className={styles.kicker}>
        <span className={styles.type}>{getCommitTypeLabel(subject)}</span>
        <span>
          <span className={baseStyles.data}>{order}</span>번째 커밋
        </span>
      </p>
      <h3 ref={titleRef} id="commit-page-title" className={baseStyles.data} tabIndex={-1}>
        {subject}
      </h3>
      <p className={styles.meta}>
        <a className={styles.sha} href={commit.html_url} aria-label={`GitHub 에서 커밋 ${shortSha} 보기`}>
          <code>{shortSha}</code>
        </a>
        {taskNumberText !== null ? (
          <span>
            할 일 <span className={baseStyles.data}>{taskNumberText}</span>
          </span>
        ) : (
          <></>
        )}
        {files !== undefined ? (
          <>
            <span>
              파일 <span className={baseStyles.data}>{files.length}</span>개
            </span>
            <CommitCounts additions={sumNumbers(files.map((file: ChangedFile): number => file.additions))} deletions={sumNumbers(files.map((file: ChangedFile): number => file.deletions))} />
          </>
        ) : (
          <></>
        )}
        <TimeText className={baseStyles.data} time={commit.commit.committer.date} />
      </p>
      {files !== undefined && isBigCommit(files) ? (
        <p className={styles.big} role="note">
          변경이 커요. 할 일을 더 잘게 나눠야 해요.
        </p>
      ) : (
        <></>
      )}
      {files?.length === GITHUB_FILES_MAX ? (
        <p className={styles.partial} role="note">
          파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.
        </p>
      ) : (
        <></>
      )}
    </header>
  );
}

function sumNumbers(numbers: readonly number[]): number {
  return numbers.reduce((total: number, number: number): number => total + number, 0);
}

function RequestGuide({ isIssueOpen }: { isIssueOpen: boolean }): JSX.Element {
  if (!isIssueOpen) {
    return (
      <p className={styles.howTo}>
        닫힌 이슈라 고쳐 달라고 요청할 수 없어요. <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
      </p>
    );
  }
  return (
    <p className={styles.howTo}>
      고칠 줄의 <strong>번호</strong>를 누르면 Claude 에게 고쳐 달라고 요청할 수 있어요.
      <span className={baseStyles.srOnly}> 키보드로는 위아래 화살표 키로 줄을 옮기고 Enter 로 골라요.</span> 지운 줄은 고를 수 없어요.
    </p>
  );
}

interface NeighborLinkProps {
  issueNumber: number;
  commit: Commit | undefined;
  label: string;
}

function NeighborLink({ issueNumber, commit, label }: NeighborLinkProps): JSX.Element {
  if (commit === undefined) {
    return <span />;
  }
  return (
    <Link to={getIssuePath(issueNumber, `commits/${commit.sha}`)}>
      <span className={styles.neighborLabel}>{label}</span>
      <span className={baseStyles.data}>{getCommitSubject(commit)}</span>
    </Link>
  );
}
