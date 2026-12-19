import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { REPOSITORY, WORKSPACE_PATH, workspacePath } from "@/config/dashboard";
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

interface FilePreviewProps {
  readonly branch: string;
  readonly path: string;
  // 나무 목록이 알려 준 파일 크기(바이트). 모르면 undefined
  readonly size: number | undefined;
}

function FilePreview({ branch, path, size }: FilePreviewProps): JSX.Element {
  if (isBinaryPath(path)) {
    return (
      <EmptyState
        compact
        title="글이 아닌 파일이라 여기서 볼 수 없어요."
        description="그림이나 압축 파일은 위의 「GitHub 에서 보기」로 열어 주세요."
      />
    );
  }
  return <TextPreview branch={branch} path={path} size={size} />;
}

function TextPreview({ branch, path, size }: FilePreviewProps): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetFileView(branch, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    if (viewQuery.error instanceof ApiError && viewQuery.error.status === 404) {
      return (
        <EmptyState
          compact
          title="이 파일을 찾지 못했어요."
          description={<>지워졌거나 이름이 바뀌었을 수 있어요. 왼쪽 목록에서 다시 골라 주세요.</>}
        />
      );
    }
    return <QueryErrorNotice error={viewQuery.error} />;
  }
  if (viewQuery.data === "") {
    // 크기가 있는데 내용이 비어 오면 여기서 그리지 못한 것이다. 빈 파일이라고 하지 않고 GitHub 으로 보낸다
    return size === undefined || size === 0
      ? <EmptyState compact title="빈 파일이에요." description="아직 아무 내용도 없어요." />
      : (
        <EmptyState
          compact
          title="여기서는 내용을 보여 줄 수 없어요."
          description={<a href={githubUrl(branch, path)} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a>}
        />
      );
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
      <EmptyState
        title="아직 브랜치가 없어요."
        description={<><code>{workspace.branch}</code> 브랜치는 Claude 가 첫 요청을 받을 때 만들어요. 그때부터 파일이 여기에 보여요.</>}
        action={<Link className="button" data-variant="primary" to={workspacePath(workspace.name, "chat")}>대화 열기</Link>}
      />
    );
  }

  const nodes: readonly TreeNode[] = buildTree(treeQuery.data, workspace.folder);
  if (nodes.length === 0) {
    return (
      <EmptyState
        title="등록한 폴더가 브랜치에 없어요."
        description={<><code>{workspace.branch}</code> 브랜치에 <code>{workspace.folder}</code> 폴더가 없어요. 이름에 오타가 없는지 보고, 목록에서 뺀 뒤 올바른 폴더로 다시 등록해 주세요.</>}
        action={<Link className="button" to={WORKSPACE_PATH}>작업 공간 목록</Link>}
      />
    );
  }

  const selectedPath: string | null = searchParams.get("path");
  const selectedSize: number | undefined = treeQuery.data.find((entry: TreeEntry) => entry.path === selectedPath)?.size;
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
            <div className={styles.previewBody}>
              <EmptyState
                compact
                title="왼쪽에서 파일을 골라 주세요."
                description={<><code>{workspace.branch}</code> 브랜치의 지금 내용을 보여 줘요. 마크다운(.md) 파일은 제목과 목록을 그려서 보여 줘요.</>}
              />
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
                <FilePreview branch={workspace.branch} path={selectedPath} size={selectedSize} />
              </div>
            </>
          )}
      </section>
    </div>
  );
}
