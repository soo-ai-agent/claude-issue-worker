// 작업의 「파일」 탭. 왼쪽에서 작업 브랜치의 파일을 고르면 오른쪽에 내용을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { getWorkspacePath, WORKSPACE_PATH } from "@/config/paths";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { buildTree, isMarkdownPath } from "@/features/workspace/utils/file-tree";
import { isNotFound } from "@/lib/error-message";
import { getGitHubFileUrl, isBinaryPath } from "@/lib/github/contents";
import { fileTextOptions, treeOptions } from "@/lib/github/workspace";
import styles from "@/features/workspace/components/workspace-files/workspace-files.module.css";
import type { Workspace } from "@/types/shared";

export function WorkspaceFilesRoute() {
  const workspace = useOutletContext<Workspace>();
  // 고른 파일의 경로는 주소에 적는다. 예: /workspace/web/files?path=src/cart.js
  const [searchParams, setSearchParams] = useSearchParams();
  const treeQuery = useQuery(treeOptions(workspace.branch));
  if (treeQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }
  const entries = treeQuery.data;
  if (entries.length === 0) {
    return (
      <EmptyState
        title="아직 브랜치가 없어요."
        description="Claude 가 첫 요청을 받을 때 만들어요."
        action={
          <Link
            className="button"
            data-variant="primary"
            to={getWorkspacePath(workspace.name, "chat")}
          >
            대화 열기
          </Link>
        }
      />
    );
  }
  const nodes = buildTree(entries, workspace.folder);
  if (nodes.length === 0) {
    return (
      <EmptyState
        title="등록한 폴더가 브랜치에 없어요."
        description="폴더 이름에 오타가 없는지 보고, 목록에서 뺀 뒤 올바른 폴더로 다시 등록해 주세요."
        action={
          <Link className="button" to={WORKSPACE_PATH}>
            작업 목록
          </Link>
        }
      />
    );
  }
  const selectedPath = searchParams.get("path");
  return (
    <div className={styles.columns}>
      <nav className={styles.tree} aria-label="파일 목록">
        <FileTreeView
          nodes={nodes}
          selectedPath={selectedPath}
          onSelect={(path) => setSearchParams({ path })}
        />
      </nav>
      <section className={styles.preview} aria-label="파일 미리보기">
        {selectedPath === null ? (
          <div className={styles.previewBody}>
            <EmptyState compact title="파일 목록에서 파일을 골라 주세요." />
          </div>
        ) : (
          <FilePreview
            branch={workspace.branch}
            path={selectedPath}
            size={entries.find((entry) => entry.path === selectedPath)?.size}
          />
        )}
      </section>
    </div>
  );
}

interface FileProps {
  branch: string;
  path: string;
  size: number | undefined;
}

function FilePreview({ branch, path, size }: FileProps) {
  return (
    <>
      <div className={styles.previewHead}>
        <h3 className={styles.path}>{path}</h3>
        <a
          className={styles.external}
          href={getGitHubFileUrl(branch, path)}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub 에서 보기(새 탭)
        </a>
      </div>
      <div className={styles.previewBody}>
        {isBinaryPath(path) ? (
          <EmptyState
            compact
            title="글이 아닌 파일이라 여기서 볼 수 없어요."
            description="위의 「GitHub 에서 보기」로 열어 주세요."
          />
        ) : (
          <FileText branch={branch} path={path} size={size} />
        )}
      </div>
    </>
  );
}

function FileText({ branch, path, size }: FileProps) {
  const textQuery = useQuery(fileTextOptions(branch, path));
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError && isNotFound(textQuery.error)) {
    return (
      <EmptyState
        compact
        title="이 파일을 찾지 못했어요."
        description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요."
      />
    );
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const text = textQuery.data;
  const isEmptyFile = size === undefined || size === 0;
  if (text === "" && isEmptyFile) {
    return <EmptyState compact title="빈 파일이에요." />;
  }
  if (text === "") {
    return (
      <EmptyState
        compact
        title="여기서는 내용을 보여 줄 수 없어요."
        description={
          <a href={getGitHubFileUrl(branch, path)} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기(새 탭)
          </a>
        }
      />
    );
  }
  if (isMarkdownPath(path)) {
    return <MarkdownFile text={text} />;
  }
  return <pre className={styles.code}>{text}</pre>;
}
