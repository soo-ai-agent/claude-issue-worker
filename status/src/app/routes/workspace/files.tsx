import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { REPOSITORY } from "@/config/dashboard";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { useGetFileView } from "@/features/workspace/hooks/use-get-file-view";
import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import type { TreeEntry, Workspace } from "@/features/workspace/types/workspace";
import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "@styles/app/routes/workspace/files.module.css";

// 글이 아닌 파일은 받아도 깨진 글자만 보이므로 GitHub 에서 열게 한다
const BINARY_PATTERN: RegExp = /\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tar|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|wasm|jar)$/i;

// 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싼다
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function FilePreview({ branch, path }: { branch: string; path: string }): JSX.Element {
  if (BINARY_PATTERN.test(path)) {
    return (
      <p className={styles.empty}>
        미리보기할 수 없는 파일이에요. <a href={`https://github.com/${REPOSITORY}/blob/${encodePath(branch)}/${encodePath(path)}`} target="_blank" rel="noreferrer">GitHub 에서 보기</a>
      </p>
    );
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

  const nodes: readonly TreeNode[] = buildTree(treeQuery.data, workspace.folder);
  if (nodes.length === 0) {
    return <p>{workspace.branch} 브랜치에 {workspace.folder} 폴더가 없어요. 폴더 이름을 확인해 주세요.</p>;
  }

  const selectedPath: string | null = searchParams.get("path");
  return (
    <div className={styles.columns}>
      <nav className={styles.tree} aria-label="파일">
        <FileTreeView
          nodes={nodes}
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
