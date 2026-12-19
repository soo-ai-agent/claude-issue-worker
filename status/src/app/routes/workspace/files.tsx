import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { REPOSITORY, workspacePath } from "@/config/dashboard";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { MarkdownFile } from "@/features/workspace/components/markdown-file";
import { useGetFileView } from "@/features/workspace/hooks/use-get-file-view";
import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import type { TreeEntry, Workspace } from "@/features/workspace/types/workspace";
import { buildTree, isBinaryPath, isMarkdownPath, type TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "@styles/app/routes/workspace/files.module.css";

// 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싼다
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function githubUrl(branch: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${encodePath(branch)}/${encodePath(path)}`;
}

function FilePreview({ branch, path }: { branch: string; path: string }): JSX.Element {
  if (isBinaryPath(path)) {
    return <p className={styles.empty}>그림이나 압축 파일처럼 글이 아닌 파일은 여기서 볼 수 없어요. 위의 「GitHub 에서 보기」로 열어 주세요.</p>;
  }
  return <TextPreview branch={branch} path={path} />;
}

function TextPreview({ branch, path }: { branch: string; path: string }): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetFileView(branch, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return <QueryErrorNotice error={viewQuery.error} />;
  }
  if (viewQuery.data === "") {
    return <p className={styles.empty}>빈 파일이에요.</p>;
  }
  if (isMarkdownPath(path)) {
    return <MarkdownFile text={viewQuery.data} />;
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
    return (
      <div className={styles.emptyCard}>
        <strong>아직 <code>{workspace.branch}</code> 브랜치가 없어요.</strong>
        <p>
          <Link to={workspacePath(workspace.name, "chat")}>대화</Link> 탭에서 첫 요청을 보내면 Claude 가 브랜치를 만들고, 그때부터 파일이 여기에 보여요.
        </p>
      </div>
    );
  }

  const nodes: readonly TreeNode[] = buildTree(treeQuery.data, workspace.folder);
  if (nodes.length === 0) {
    return (
      <div className={styles.emptyCard}>
        <strong><code>{workspace.branch}</code> 브랜치에 <code>{workspace.folder}</code> 폴더가 없어요.</strong>
        <p>폴더 이름에 오타가 없는지 확인해 주세요. 작업 공간 목록에서 빼고 올바른 폴더로 다시 등록하면 돼요.</p>
      </div>
    );
  }

  const selectedPath: string | null = searchParams.get("path");
  return (
    <div className={styles.columns}>
      <nav className={styles.tree} aria-label="파일 목록">
        <FileTreeView
          nodes={nodes}
          selectedPath={selectedPath}
          onSelect={(path: string): void => setSearchParams({ path: path })}
        />
      </nav>
      <section className={styles.preview} aria-label="파일 미리보기">
        {selectedPath === null
          ? (
            <div className={styles.placeholder}>
              <strong>왼쪽에서 파일을 골라 주세요.</strong>
              <p>
                <code>{workspace.branch}</code> 브랜치에 있는 지금 내용을 보여 줘요. 마크다운(.md) 파일은 제목과 목록을 그려서 보여 줘요.
              </p>
            </div>
          )
          : (
            <>
              <div className={styles.previewHead}>
                <h3 className={styles.path}>{selectedPath}</h3>
                <a className={styles.external} href={githubUrl(workspace.branch, selectedPath)} target="_blank" rel="noopener noreferrer">
                  GitHub 에서 보기(새 탭)
                </a>
              </div>
              <div className={styles.previewBody}>
                <FilePreview branch={workspace.branch} path={selectedPath} />
              </div>
            </>
          )}
      </section>
    </div>
  );
}
