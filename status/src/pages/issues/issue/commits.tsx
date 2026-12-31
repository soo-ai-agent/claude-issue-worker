import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState, type JSX, type ToggleEvent } from "react";
import { Link, useOutletContext, useParams, type Params } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";
import { findCommit, findTaskNumberText, getCommitSubject, groupCommits, isBigCommit, type CommitGroup } from "@/features/dashboard/utils/commits";
import { commitFilesOptions } from "@/lib/github/issue";
import { CommitPage } from "@/pages/issues/issue/commit-page";
import type { Commit } from "@/types/github/commit";
import type { ChangedFile } from "@/types/changed-file";
import type { IssueDetail } from "@/types/issue-detail";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetCommitFiles } from "@/hooks/use-get-commit-files";

// issue-commits.module.css 의 미디어쿼리와 같은 폭이어야 한다
const TWO_COLUMN_QUERY: string = "(min-width: 1181px)";

export function IssueCommitsRoute(): JSX.Element {
  const { sha }: Readonly<Params<string>> = useParams();
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const { commits }: IssueDetail = detail;
  const issueNumber: number = detail.issue.number;
  if (commits.length === 0) {
    return <EmptyState title="아직 커밋이 없어요." description="일꾼이 커밋을 올리면 여기에 보여요." />;
  }
  const openCommit: Commit | undefined = sha === undefined ? commits[0] : findCommit(commits, sha);
  return (
    <div className={styles.layout}>
      <CommitList issueNumber={issueNumber} commits={commits} openSha={openCommit?.sha} />
      <div className={styles.page}>
        {openCommit === undefined ? (
          <EmptyState
            title="이 이슈의 커밋이 아니에요."
            description="커밋을 다시 쓴 뒤라면 번호가 바뀌었을 수 있어요."
            action={<ButtonLink to={getIssuePath(issueNumber, "commits")}>커밋 목록으로</ButtonLink>}
          />
        ) : (
          <CommitPage detail={detail} commit={openCommit} />
        )}
      </div>
    </div>
  );
}

interface CommitListProps {
  issueNumber: number;
  commits: Commit[];
  openSha: string | undefined;
}

function CommitList({ issueNumber, commits, openSha }: CommitListProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  // 고른 커밋의 파일이 도착하면 목록도 다시 그리려고, 결과를 쓰지 않고 구독만 한다
  useGetCommitFiles(openSha ?? "");
  const listRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const [isListOpen, setIsListOpen] = useState<boolean>((): boolean => window.matchMedia(TWO_COLUMN_QUERY).matches);
  const openIndex: number = commits.findIndex((commit: Commit): boolean => commit.sha === openSha);

  function isKnownBig(commit: Commit): boolean {
    const files: ChangedFile[] | undefined = queryClient.getQueryData(commitFilesOptions(commit.sha).queryKey);
    return files !== undefined && isBigCommit(files);
  }

  return (
    <nav ref={listRef} className={styles.list} aria-labelledby="commit-list-title">
      <details open={isListOpen} onToggle={(event: ToggleEvent<HTMLDetailsElement>): void => setIsListOpen(event.currentTarget.open)}>
        <summary>
          <h3 id="commit-list-title">
            커밋 <span className={baseStyles.data}>{commits.length}</span>개
          </h3>
          {openIndex !== -1 ? (
            <span className={styles.now}>
              지금 <span className={baseStyles.data}>{openIndex + 1}</span>번째
            </span>
          ) : (
            <></>
          )}
        </summary>
        <p className={styles.hint}>번호는 커밋한 순서예요.</p>
        {groupCommits(commits).map(
          (group: CommitGroup): JSX.Element => (
            <section key={group.label}>
              <h4>
                {group.label} <span className={baseStyles.data}>{group.entries.length}</span>개
              </h4>
              <ol>
                {group.entries.map(
                  ({ commit, order }): JSX.Element => (
                    <CommitLink key={commit.sha} issueNumber={issueNumber} commit={commit} order={order} isBig={isKnownBig(commit)} isOpen={commit.sha === openSha} listRef={listRef} />
                  ),
                )}
              </ol>
            </section>
          ),
        )}
      </details>
    </nav>
  );
}

interface CommitLinkProps {
  issueNumber: number;
  commit: Commit;
  order: number;
  isBig: boolean;
  isOpen: boolean;
  listRef: RefObject<HTMLElement | null>;
}

function CommitLink({ issueNumber, commit, order, isBig, isOpen, listRef }: CommitLinkProps): JSX.Element {
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);
  const taskNumberText: string | null = findTaskNumberText(commit.commit.message);

  // scrollIntoView 는 목록뿐 아니라 창까지 밀어서 쓰지 않는다
  useEffect((): void => {
    const list: HTMLElement | null = listRef.current;
    const link: HTMLAnchorElement | null = linkRef.current;
    if (!isOpen || list === null || link === null) {
      return;
    }
    const linkBox: DOMRect = link.getBoundingClientRect();
    const listBox: DOMRect = list.getBoundingClientRect();
    const hiddenAbove: number = Math.min(0, linkBox.top - listBox.top);
    const hiddenBelow: number = Math.max(0, linkBox.bottom - listBox.bottom);
    list.scrollTop += hiddenAbove + hiddenBelow;
  }, [isOpen, listRef]);

  return (
    <li>
      <Link ref={linkRef} className={styles.entry} to={getIssuePath(issueNumber, `commits/${commit.sha}`)} aria-current={isOpen ? "page" : undefined}>
        <span className={styles.order} aria-label={`${order}번째 커밋`}>
          {order}
        </span>
        <span className={styles.subject}>{getCommitSubject(commit)}</span>
        {taskNumberText !== null ? (
          <span className={styles.task}>
            할 일 <span className={baseStyles.data}>{taskNumberText}</span>
          </span>
        ) : (
          <></>
        )}
        {isBig ? <span className={styles.big}>변경이 커요</span> : <></>}
      </Link>
    </li>
  );
}
