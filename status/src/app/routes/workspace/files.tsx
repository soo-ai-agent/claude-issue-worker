import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { useGetFileView } from "@/features/workspace/hooks/use-get-file-view";
import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import type { TreeEntry, Workspace } from "@/features/workspace/types/workspace";
import { buildTree } from "@/features/workspace/utils/file-tree";
import styles from "@styles/app/routes/workspace/files.module.css";

function FilePreview({ branch, path }: { branch: string; path: string }): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetFileView(branch, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return <QueryErrorNotice error={viewQuery.error} />;
  }
  if (/\.(md|markdown)$/i.test(path)) {
    // GitHub 이 마크다운을 그리며 스크립트와 이벤트 속성을 걸러 낸 HTML 이다
    return <article className={styles.markdown} dangerouslySetInnerHTML={{ __html: viewQuery.data }} />;
  }
  return <pre className={styles.code}>{viewQuery.data}</pre>;
}

export function WorkspaceFilesRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  const [searchParams, setSearchParams] = useSearchParams();
  const treeQuery: UseQueryResult<readonly TreeEntry[], Error> = useGetTree(workspace.branch);
  if (treeQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }
  if (treeQuery.data.length === 0) {
    return <p>아직 {workspace.branch} 브랜치가 없어요. 대화에서 첫 요청을 보내면 만들어져요.</p>;
  }

  const selectedPath: string | null = searchParams.get("path");
  return (
    <div className={styles.columns}>
      <nav className={styles.tree} aria-label="파일">
        <FileTreeView
          nodes={buildTree(treeQuery.data, workspace.folder)}
          selectedPath={selectedPath}
          onSelect={(path: string): void => setSearchParams({ path: path })}
        />
      </nav>
      <section className={styles.preview} aria-label="미리보기">
        {selectedPath === null
          ? <p className={styles.empty}>왼쪽에서 파일을 고르면 여기에 보여요. 마크다운은 그려서 보여요.</p>
          : (
            <>
              <h3 className={styles.path}>{selectedPath}</h3>
              <FilePreview branch={workspace.branch} path={selectedPath} />
            </>
          )}
      </section>
    </div>
  );
}
