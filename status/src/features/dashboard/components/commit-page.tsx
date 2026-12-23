import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { branchOfIssue, filesPath, issuePath } from "@/config/dashboard";
import { CodeRequestGuide, SelectableCode } from "@/features/dashboard/components/selectable-code";
import { type LineRange, rowsOfPatch } from "@/features/dashboard/utils/code-request";
import {
  bodyTextOfCommit, hasNoChangedLines, isBigCommit, neighborsOfCommit, subjectOfCommit, taskOfCommit, typeLabelOfSubject,
} from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/dashboard";
import type { Commit, CommitFile } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/commit-page.module.css";

// GitHub 이 알려 주는 파일 상태 가운데 따로 알릴 것만. 고친 파일(modified)은 표시하지 않는다
const FILE_STATUS_TEXT: Record<string, string> = { added: "새 파일", removed: "지움", renamed: "이름 바꿈" };

// GitHub 은 커밋 하나의 파일을 이 수까지만 알려 준다
const GITHUB_FILES_MAX: number = 300;

const sum = (files: readonly CommitFile[], key: "additions" | "deletions"): number =>
  files.reduce((total: number, file: CommitFile) => total + file[key], 0);

function Counts({ additions, deletions }: { additions: number; deletions: number }): JSX.Element {
  return (
    <span className={styles.counts}>
      <span className={styles.added} aria-label={`${additions}줄 더함`}>+{additions}</span>
      <span className={styles.deleted} aria-label={`${deletions}줄 뺌`}>−{deletions}</span>
    </span>
  );
}

interface FileCardProps {
  readonly detail: IssueDetail;
  readonly commit: Commit;
  readonly file: CommitFile;
  // 이 파일에서 고른 줄. 다른 파일을 골랐거나 고르지 않았으면 null
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
}

function FilePatch({ detail, commit, file, range, onRangeChange }: FileCardProps): JSX.Element {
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
      onRangeChange={onRangeChange}
    />
  );
}

function FileCard(props: FileCardProps): JSX.Element {
  const { detail, file } = props;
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
        {hasNoChangedLines(file) ? null : <Counts additions={file.additions} deletions={file.deletions} />}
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
      <FilePatch {...props} />
    </section>
  );
}

interface CommitPageProps {
  // 이슈의 커밋(오래된 것부터), 코멘트, PR 이 든 묶음
  readonly detail: IssueDetail;
  readonly commit: Commit;
  readonly filesQuery: UseQueryResult<readonly CommitFile[], Error>;
}

/** 커밋 한 개의 페이지입니다. 머리, 메시지 본문, 파일마다 diff 카드, 앞뒤 커밋 링크 순서예요. */
export function CommitPage({ detail, commit, filesQuery }: CommitPageProps): JSX.Element {
  const { issue, commits } = detail;
  const issueNumber: number = issue.number;
  // 고른 줄. 커밋 번호와 함께 들고 있어, 다른 커밋으로 넘어가면 저절로 풀린다
  const [picked, setPicked] = useState<{ sha: string; filename: string; range: LineRange } | null>(null);
  const subject: string = subjectOfCommit(commit);
  const task: string | null = taskOfCommit(commit.commit.message);
  const body: string = bodyTextOfCommit(commit.commit.message);
  const files: readonly CommitFile[] | undefined = filesQuery.data;
  const { previous, next } = neighborsOfCommit(commits, commit.sha);
  const time: string = commit.commit.committer.date;
  const articleRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const shownSha = useRef<string>(commit.sha);

  // 다른 커밋을 고르면 그 커밋의 머리로 옮긴다. 긴 diff 의 끝에서 「다음 커밋」을 눌러도 새 페이지의 처음부터 읽는다.
  // 처음 그릴 때는 그대로 둔다(이슈 머리와 탭이 보여야 한다)
  useEffect(() => {
    if (shownSha.current === commit.sha) {
      return;
    }
    shownSha.current = commit.sha;
    articleRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [commit.sha]);

  function neighborLink(neighbor: Commit | undefined, label: string): JSX.Element {
    if (neighbor === undefined) {
      return <span />;
    }
    return (
      <Link to={issuePath(issueNumber, `commits/${neighbor.sha}`)}>
        <span className={styles.neighborLabel}>{label}</span>
        <span className="data">{subjectOfCommit(neighbor)}</span>
      </Link>
    );
  }

  return (
    <article ref={articleRef} className={styles.commit} aria-labelledby="commit-page-title">
      <header className={styles.head}>
        <p className={styles.kicker}>
          <span className={styles.type}>{typeLabelOfSubject(subject)}</span>
          <span><span className="data">{commits.indexOf(commit) + 1}</span>번째 커밋</span>
        </p>
        <h3 ref={titleRef} id="commit-page-title" className="data" tabIndex={-1}>{subject}</h3>
        <p className={styles.meta}>
          <a className={styles.sha} href={commit.html_url} aria-label={`GitHub 에서 커밋 ${commit.sha.slice(0, 7)} 보기`}>
            <code>{commit.sha.slice(0, 7)}</code>
          </a>
          {task === null ? null : <span>할 일 <span className="data">{task}</span></span>}
          {files === undefined ? null : (
            <>
              <span>파일 <span className="data">{files.length}</span>개</span>
              <Counts additions={sum(files, "additions")} deletions={sum(files, "deletions")} />
            </>
          )}
          <time className="data" dateTime={time} title={fullTimeText(time)}>{shortTimeText(time)}</time>
        </p>
        {files !== undefined && isBigCommit(files)
          ? <p className={styles.big} role="note">변경이 커요. 할 일을 더 잘게 나눠야 해요.</p>
          : null}
        {files?.length === GITHUB_FILES_MAX
          ? <p className={styles.partial} role="note">파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.</p>
          : null}
      </header>
      {body === "" ? null : <p className={styles.body}>{body}</p>}
      {filesQuery.isPending ? <QueryLoading /> : null}
      {filesQuery.isError ? <QueryErrorNotice error={filesQuery.error} /> : null}
      {files?.length === 0 ? <p className={styles.noPatch}>바뀐 파일이 없어요.</p> : null}
      {files === undefined || files.length === 0
        ? null
        : (
          <p className={styles.howTo}>
            <CodeRequestGuide issue={issue} />
            {issue.state === "open" ? " 지운 줄(줄 머리가 − 인 줄)은 지금 코드에 없어서 고를 수 없어요." : null}
          </p>
        )}
      {files?.map((file: CommitFile) => (
        <FileCard
          key={file.filename}
          detail={detail}
          commit={commit}
          file={file}
          range={picked?.sha === commit.sha && picked.filename === file.filename ? picked.range : null}
          onRangeChange={(range: LineRange | null): void =>
            setPicked(range === null ? null : { sha: commit.sha, filename: file.filename, range: range })}
        />
      ))}
      <nav className={styles.neighbors} aria-label="이전 커밋과 다음 커밋">
        {neighborLink(previous, "← 이전 커밋")}
        {neighborLink(next, "다음 커밋 →")}
      </nav>
    </article>
  );
}
