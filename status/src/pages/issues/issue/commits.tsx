// 이슈의 「커밋」 탭. 왼쪽에는 커밋 목록을, 오른쪽에는 고른 커밋이 바꾼 코드를 보여 준다
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-commits.module.css";
import {
  findCommit,
  findTaskNumberText,
  getCommitSubject,
  groupCommits,
  isBigCommit,
} from "@/features/dashboard/utils/commits";
import { commitFilesOptions, issueDetailOptions } from "@/lib/github/issue";
import { CommitPage } from "@/pages/issues/issue/commit-page";
import type { Commit } from "@/types/github";

// issue-commits.module.css 의 미디어쿼리와 같은 폭이어야 한다
const TWO_COLUMN_QUERY = "(min-width: 1181px)";

export function IssueCommitsRoute() {
  const params = useParams();
  const issueNumber = Number(params.issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const { commits } = detail;
  if (commits.length === 0) {
    return (
      <EmptyState title="아직 커밋이 없어요." description="일꾼이 커밋을 올리면 여기에 보여요." />
    );
  }
  // 주소에 커밋을 적지 않았으면 첫 커밋을 연다
  const openCommit = params.sha === undefined ? commits[0] : findCommit(commits, params.sha);
  return (
    <div className={styles.layout}>
      <CommitList issueNumber={issueNumber} commits={commits} openSha={openCommit?.sha} />
      <div className={styles.page}>
        {openCommit === undefined ? (
          <EmptyState
            title="이 이슈의 커밋이 아니에요."
            description="커밋을 다시 쓴 뒤라면 번호가 바뀌었을 수 있어요."
            action={
              <Link className="button" to={getIssuePath(issueNumber, "commits")}>
                커밋 목록으로
              </Link>
            }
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

// 커밋을 종류(기능 추가, 버그 수정 …)마다 묶어 보여 준다. 좁은 화면에서는 접힌 채로 시작한다
function CommitList({ issueNumber, commits, openSha }: CommitListProps) {
  const queryClient = useQueryClient();
  // 고른 커밋의 파일이 도착했을 때 목록도 다시 그리려고, 결과를 쓰지 않고 구독만 한다
  useQuery(commitFilesOptions(openSha ?? ""));
  const listRef = useRef<HTMLElement>(null);
  const [isListOpen, setIsListOpen] = useState(() => window.matchMedia(TWO_COLUMN_QUERY).matches);
  const openIndex = commits.findIndex((commit) => commit.sha === openSha);

  // 커밋의 파일은 열어 본 것만 받으므로, 이미 받아 둔 커밋만 크기를 안다
  function isKnownBig(commit: Commit) {
    const files = queryClient.getQueryData(commitFilesOptions(commit.sha).queryKey);
    return files !== undefined && isBigCommit(files);
  }

  return (
    <nav ref={listRef} className={styles.list} aria-labelledby="commit-list-title">
      <details open={isListOpen} onToggle={(event) => setIsListOpen(event.currentTarget.open)}>
        <summary>
          <h3 id="commit-list-title">
            커밋 <span className="data">{commits.length}</span>개
          </h3>
          {openIndex !== -1 && (
            <span className={styles.now}>
              지금 <span className="data">{openIndex + 1}</span>번째
            </span>
          )}
        </summary>
        <p className={styles.hint}>번호는 커밋한 순서예요.</p>
        {groupCommits(commits).map((group) => (
          <section key={group.label}>
            <h4>
              {group.label} <span className="data">{group.entries.length}</span>개
            </h4>
            <ol>
              {group.entries.map(({ commit, order }) => (
                <CommitLink
                  key={commit.sha}
                  issueNumber={issueNumber}
                  commit={commit}
                  order={order}
                  isBig={isKnownBig(commit)}
                  isOpen={commit.sha === openSha}
                  listRef={listRef}
                />
              ))}
            </ol>
          </section>
        ))}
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

function CommitLink({ issueNumber, commit, order, isBig, isOpen, listRef }: CommitLinkProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  const taskNumberText = findTaskNumberText(commit.commit.message);

  // 고른 커밋이 목록에서 가려져 있으면 보일 만큼만 목록을 민다.
  // scrollIntoView 는 목록뿐 아니라 창까지 밀어서 쓰지 않는다
  useEffect(() => {
    const list = listRef.current;
    const link = linkRef.current;
    if (!isOpen || list === null || link === null) {
      return;
    }
    const linkBox = link.getBoundingClientRect();
    const listBox = list.getBoundingClientRect();
    const hiddenAbove = Math.min(0, linkBox.top - listBox.top);
    const hiddenBelow = Math.max(0, linkBox.bottom - listBox.bottom);
    list.scrollTop += hiddenAbove + hiddenBelow;
  }, [isOpen, listRef]);

  return (
    <li>
      <Link
        ref={linkRef}
        className={styles.entry}
        to={getIssuePath(issueNumber, `commits/${commit.sha}`)}
        aria-current={isOpen ? "page" : undefined}
      >
        <span className={styles.order} aria-label={`${order}번째 커밋`}>
          {order}
        </span>
        <span className={styles.subject}>{getCommitSubject(commit)}</span>
        {taskNumberText !== null && (
          <span className={styles.task}>
            할 일 <span className="data">{taskNumberText}</span>
          </span>
        )}
        {isBig && <span className={styles.big}>변경이 커요</span>}
      </Link>
    </li>
  );
}
