import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { WORKSPACE_PATH, getWorkspacePath } from "@/config/paths";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { TextPreview } from "@/features/workspace/components/workspace-files/text-preview";
import { useWorkspaceFiles } from "@/features/workspace/hooks/use-workspace-files";
import { getGitHubFileUrl, isBinaryPath } from "@/lib/github/contents";
import type { Workspace } from "@/types/workspace";
import styles from "./workspace-files.module.css";

export function WorkspaceFiles({ workspace }: { workspace: Workspace }) {
  const view = useWorkspaceFiles(workspace);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "no-branch") {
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
  if (view.status === "no-folder") {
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
  return (
    <div className={styles.columns}>
      <nav className={styles.tree} aria-label="파일 목록">
        <FileTreeView nodes={view.nodes} selectedPath={view.selectedPath} onSelect={view.select} />
      </nav>
      <section className={styles.preview} aria-label="파일 미리보기">
        {view.selectedPath === null ? (
          <div className={styles.previewBody}>
            <EmptyState compact title="파일 목록에서 파일을 골라 주세요." />
          </div>
        ) : (
          <>
            <div className={styles.previewHead}>
              <h3 className={styles.path}>{view.selectedPath}</h3>
              <a
                className={styles.external}
                href={getGitHubFileUrl(workspace.branch, view.selectedPath)}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub 에서 보기(새 탭)
              </a>
            </div>
            <div className={styles.previewBody}>
              {isBinaryPath(view.selectedPath) ? (
                <EmptyState
                  compact
                  title="글이 아닌 파일이라 여기서 볼 수 없어요."
                  description="위의 「GitHub 에서 보기」로 열어 주세요."
                />
              ) : (
                <TextPreview
                  branch={workspace.branch}
                  path={view.selectedPath}
                  size={view.selectedSize}
                />
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
