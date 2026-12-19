import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type SyntheticEvent, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useGetCommitFiles } from "@/features/dashboard/hooks/use-get-commit-files";
import type { Commit, CommitFile } from "@/types/github";
import styles from "@styles/features/dashboard/components/commit-item.module.css";

function CommitFiles({ sha }: { sha: string }): JSX.Element {
  const filesQuery: UseQueryResult<readonly CommitFile[], Error> = useGetCommitFiles(sha);
  if (filesQuery.isPending) {
    return <QueryLoading />;
  }
  if (filesQuery.isError) {
    return <QueryErrorNotice error={filesQuery.error} />;
  }
  if (filesQuery.data.length === 0) {
    return <p className={styles.noFiles}>바뀐 파일이 없어요.</p>;
  }
  return (
    <ul className={styles.files}>
      {filesQuery.data.map((file: CommitFile) => (
        <li key={file.filename}>
          <code className={styles.filename}>{file.filename}</code>
          <span className={styles.added} aria-label={`${file.additions}줄 더함`}>+{file.additions}</span>
          <span className={styles.deleted} aria-label={`${file.deletions}줄 뺌`}>-{file.deletions}</span>
        </li>
      ))}
    </ul>
  );
}

/** 커밋 한 줄입니다. 펼치면 그 커밋이 고친 파일을 읽어 보여 줍니다. */
export function CommitItem({ commit }: { commit: Commit }): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  function changeOpen(event: SyntheticEvent<HTMLDetailsElement>): void {
    setIsOpen(event.currentTarget.open);
  }

  return (
    <details className={styles.commit} open={isOpen} onToggle={changeOpen}>
      <summary>
        <a className={styles.sha} href={commit.html_url} title="GitHub 에서 커밋 보기"><code>{commit.sha.slice(0, 7)}</code></a>
        <span className={styles.message}>{commit.commit.message.split("\n")[0]}</span>
      </summary>
      {isOpen ? <CommitFiles sha={commit.sha} /> : null}
    </details>
  );
}
