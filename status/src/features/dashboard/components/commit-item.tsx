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
  return (
    <ul className={styles.files}>
      {filesQuery.data.map((file: CommitFile) => (
        <li key={file.filename}>
          <code>{file.filename}</code> <span className={styles.added}>+{file.additions}</span>{" "}
          <span className={styles.deleted}>-{file.deletions}</span>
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
        <a href={commit.html_url}><code>{commit.sha.slice(0, 7)}</code></a> {commit.commit.message.split("\n")[0]}
      </summary>
      {isOpen ? <CommitFiles sha={commit.sha} /> : null}
    </details>
  );
}
