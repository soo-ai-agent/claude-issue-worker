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
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./commit-page.module.css";

// GitHub 은 커밋 하나의 파일을 이 수까지만 알려 준다
const GITHUB_FILES_MAX: number = 300;

/** 커밋 한 개의 페이지입니다. 머리, 메시지 본문, 파일마다 diff 카드, 앞뒤 커밋 링크 순서예요. */
export function CommitPage({ issueNumber, sha }: { readonly issueNumber: number; readonly sha: string }): JSX.Element {
  const view: CommitPageView = useCommitPage(issueNumber, sha);
  const [picked, setPicked] = useState<PickedLines | null>(null);
  const articleRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const titleRef: RefObject<HTMLHeadingElement | null> = useRef<HTMLHeadingElement>(null);
  const shownSha: RefObject<string> = useRef<string>(sha);

  // 다른 커밋을 고르면 그 커밋의 머리로 옮긴다. 긴 diff 의 끝에서 「다음 커밋」을 눌러도 새 페이지의 처음부터 읽는다.
  // 처음 그릴 때는 그대로 둔다(이슈 머리와 탭이 보여야 한다). 스크롤과 포커스는 React 가 그리지 않는 값이라 ref 로 맞춘다
  useEffect((): void => {
    if (shownSha.current === sha) {
      return;
    }
    shownSha.current = sha;
    articleRef.current?.scrollIntoView({ block: "start" });
    titleRef.current?.focus({ preventScroll: true });
  }, [sha]);

  function changeRange(filename: string, range: LineRange | null): void {
    setPicked(range === null ? null : { sha: sha, filename: filename, range: range });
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
          {view.files.files === null ? null : (
            <>
              <span>파일 <span className="data">{view.files.files.length}</span>개</span>
              <CommitCounts additions={view.files.additions} deletions={view.files.deletions} />
            </>
          )}
          <time className="data" dateTime={time} title={fullTimeText(time)}>{shortTimeText(time)}</time>
        </p>
        {view.files.isBig
          ? <p className={styles.big} role="note">변경이 커요. 할 일을 더 잘게 나눠야 해요.</p>
          : null}
        {view.files.files?.length === GITHUB_FILES_MAX
          ? <p className={styles.partial} role="note">파일이 많아 처음 {GITHUB_FILES_MAX}개만 보여요. 파일 수와 줄 수도 그만큼만 센 값이에요.</p>
          : null}
      </header>
      {view.body === "" ? null : <p className={styles.body}>{view.body}</p>}
      {view.files.isPending ? <QueryLoading /> : null}
      {view.files.error === null ? null : <QueryErrorNotice error={view.files.error} />}
      {view.files.files?.length === 0 ? <p className={styles.noPatch}>바뀐 파일이 없어요.</p> : null}
      {view.files.files === null || view.files.files.length === 0
        ? null
        : (
          <p className={styles.howTo}>
            <CodeRequestGuide issue={view.detail.issue} />
            {view.detail.issue.state === "open" ? " 지운 줄은 고를 수 없어요." : null}
          </p>
        )}
      {view.files.files?.map((file: CommitFile): JSX.Element => (
        <CommitFileCard
          key={file.filename}
          detail={view.detail}
          commit={view.commit}
          file={file}
          range={picked?.sha === sha && picked.filename === file.filename ? picked.range : null}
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
