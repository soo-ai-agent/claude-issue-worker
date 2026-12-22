import { type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { type JSX, type ReactNode, type SyntheticEvent, useEffect, useRef, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import { issueQueryKeys } from "@/api/issue";
import { EmptyState } from "@/components/ui/empty-state";
import { issuePath } from "@/config/dashboard";
import { CommitPage } from "@/features/dashboard/components/commit-page";
import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import {
  type CommitEntry, type CommitGroup, findCommit, groupCommits, isBigCommit, subjectOfCommit, taskOfCommit,
} from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/dashboard";
import type { Commit, CommitFile } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/commits.module.css";

// 이 폭부터 목록과 커밋을 두 칸으로 둔다. commits.module.css 의 미디어쿼리와 같은 값이에요
const TWO_COLUMNS: string = "(min-width: 1181px)";

interface CommitsLayoutProps {
  readonly detail: IssueDetail;
  // 지금 고른 커밋. 주소의 커밋이 이 이슈의 것이 아니면 undefined
  readonly currentSha?: string;
  readonly children: ReactNode;
}

/** 왼쪽에 종류별 커밋 목록, 오른쪽에 고른 커밋 한 개를 둡니다. */
function CommitsLayout({ detail, currentSha, children }: CommitsLayoutProps): JSX.Element {
  const queryClient = useQueryClient();
  const issueNumber: number = detail.issue.number;
  const groups: CommitGroup[] = groupCommits(detail.commits);
  const currentOrder: number = detail.commits.findIndex((commit: Commit) => commit.sha === currentSha) + 1;
  const listRef = useRef<HTMLElement>(null);
  // 한 칸으로 쌓이는 좁은 화면에서는 목록을 접어 둬서, 고른 커밋이 첫 화면에 보이게 한다
  const [isListOpen, setIsListOpen] = useState<boolean>(() => window.matchMedia(TWO_COLUMNS).matches);

  function changeListOpen(event: SyntheticEvent<HTMLDetailsElement>): void {
    setIsListOpen(event.currentTarget.open);
  }

  // 고른 줄이 목록 안에 보이게 목록만 민다. scrollIntoView 는 창까지 밀어서 쓰지 않는다(쌓인 화면에서 창이 목록으로 끌려간다)
  useEffect(() => {
    const list: HTMLElement | null = listRef.current;
    const row: DOMRect | undefined = list?.querySelector('[aria-current="page"]')?.getBoundingClientRect();
    if (list === null || row === undefined) {
      return;
    }
    const box: DOMRect = list.getBoundingClientRect();
    list.scrollTop += Math.min(0, row.top - box.top) + Math.max(0, row.bottom - box.bottom);
  }, [currentSha]);

  function entryItem({ commit, order }: CommitEntry): JSX.Element {
    const task: string | null = taskOfCommit(commit.commit.message);
    // 이미 읽은 파일로만 판정한다. 목록 때문에 커밋마다 요청을 새로 보내지 않는다
    const files: readonly CommitFile[] | undefined = queryClient.getQueryData(issueQueryKeys.commitFiles(commit.sha));
    return (
      <li key={commit.sha}>
        <Link
          className={styles.entry}
          to={issuePath(issueNumber, `commits/${commit.sha}`)}
          aria-current={commit.sha === currentSha ? "page" : undefined}
        >
          <span className={styles.order} aria-label={`${order}번째 커밋`}>{order}</span>
          <span className={styles.subject}>{subjectOfCommit(commit)}</span>
          {task === null ? null : <span className={styles.task}>할 일 <span className="data">{task}</span></span>}
          {files !== undefined && isBigCommit(files) ? <span className={styles.big}>변경이 커요</span> : null}
        </Link>
      </li>
    );
  }

  return (
    <div className={styles.layout}>
      <nav ref={listRef} className={styles.list} aria-labelledby="commit-list-title">
        <details open={isListOpen} onToggle={changeListOpen}>
          <summary>
            <h3 id="commit-list-title">커밋 <span className="data">{detail.commits.length}</span>개</h3>
            {currentOrder === 0 ? null : <span className={styles.now}>지금 <span className="data">{currentOrder}</span>번째</span>}
          </summary>
          <p className={styles.hint}>종류별로 묶었어요. 번호는 커밋한 순서예요.</p>
          {groups.map((group: CommitGroup) => (
            <section key={group.label}>
              <h4>{group.label} <span className="data">{group.entries.length}</span>개</h4>
              <ol>{group.entries.map(entryItem)}</ol>
            </section>
          ))}
        </details>
      </nav>
      <div className={styles.page}>{children}</div>
    </div>
  );
}

function SelectedCommit({ detail, commit }: { detail: IssueDetail; commit: Commit }): JSX.Element {
  // 목록보다 위에서 읽어야, 파일이 도착했을 때 목록의 「변경이 커요」도 함께 다시 그려진다
  const filesQuery: UseQueryResult<readonly CommitFile[], Error> = useGetCommitFiles(commit.sha);
  return (
    <CommitsLayout detail={detail} currentSha={commit.sha}>
      <CommitPage issueNumber={detail.issue.number} commits={detail.commits} commit={commit} filesQuery={filesQuery} />
    </CommitsLayout>
  );
}

export function IssueCommitsRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const { sha } = useParams();
  if (detail.commits.length === 0) {
    return <EmptyState title="아직 커밋이 없어요." description="일꾼이 커밋을 올리면 하나씩 따로 볼 수 있어요." />;
  }
  // 주소에 커밋이 없으면 가장 먼저 한 커밋을 보여 준다
  const commit: Commit | undefined = sha === undefined ? detail.commits[0] : findCommit(detail.commits, sha);
  if (commit === undefined) {
    return (
      <CommitsLayout detail={detail}>
        <EmptyState
          title="이 이슈의 커밋이 아니에요."
          description="주소의 커밋이 이 이슈의 브랜치에 없어요. 브랜치를 다시 쓴 뒤라면 번호가 바뀌었을 수 있어요."
          action={<Link className="button" to={issuePath(detail.issue.number, "commits")}>커밋 목록으로</Link>}
        />
      </CommitsLayout>
    );
  }
  return <SelectedCommit detail={detail} commit={commit} />;
}
