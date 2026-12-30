// 작업의 「변경분」 탭. 작업 브랜치가 기준 브랜치와 무엇이 다른지 파일마다 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { REPOSITORY } from "@/config/dashboard";
import { getWorkspacePath } from "@/config/paths";
import { repositoryOptions } from "@/lib/github/repository";
import { settingsFileOptions } from "@/lib/github/settings";
import { changesOptions } from "@/lib/github/workspace";
import styles from "@/features/workspace/components/workspace-changes/workspace-changes.module.css";
import type { ChangedFile, Workspace } from "@/types/shared";

export function WorkspaceChangesRoute() {
  const workspace = useOutletContext<Workspace>();
  const repositoryQuery = useQuery(repositoryOptions());
  const settingsQuery = useQuery(settingsFileOptions());
  // 설정에 기준 브랜치가 없거나 설정을 읽지 못하면 저장소의 기본 브랜치와 견준다
  let baseBranch: string | null = null;
  if (repositoryQuery.data !== undefined && !settingsQuery.isPending) {
    baseBranch =
      settingsQuery.data?.values.CLAUDE_BASE_BRANCH || repositoryQuery.data.default_branch;
  }
  // 기준 브랜치를 알기 전에는 묻지 않는다
  const changesQuery = useQuery(changesOptions(baseBranch, workspace.branch));

  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (changesQuery.isLoadingError) {
    return <QueryErrorNotice error={changesQuery.error} />;
  }
  if (baseBranch === null || changesQuery.isPending) {
    return <QueryLoading />;
  }
  const files = changesQuery.data;
  // 작업 브랜치가 아직 없으면 null 이 온다
  if (files === null) {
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
  return (
    <>
      <p className={styles.summary}>
        기준 브랜치 <code>{baseBranch}</code> 와 비교해 바뀐 내용이에요.
      </p>
      {files.length === 0 ? (
        <EmptyState
          title="기준 브랜치와 달라진 파일이 없어요."
          description="대화에서 일을 시키면 여기에 쌓여요."
          action={
            <Link className="button" to={getWorkspacePath(workspace.name, "chat")}>
              대화 열기
            </Link>
          }
        />
      ) : (
        <>
          <p className={styles.summary}>
            기준 브랜치에 넣으려면 PR 을 열어 병합해 주세요.{" "}
            <a
              href={getNewPullRequestUrl(baseBranch, workspace.branch)}
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub 에서 PR 열기(새 탭)
            </a>
          </p>
          <Totals files={files} />
          {files.map((file) => (
            <FileChange key={file.filename} file={file} />
          ))}
        </>
      )}
    </>
  );
}

function Totals({ files }: { files: ChangedFile[] }) {
  let additions = 0;
  let deletions = 0;
  for (const file of files) {
    additions += file.additions;
    deletions += file.deletions;
  }
  return (
    <dl className={styles.totals}>
      <div>
        <dt>바뀐 파일</dt>
        <dd>{files.length}개</dd>
      </div>
      <div>
        <dt>더한 줄</dt>
        <dd className={styles.add}>+{additions}</dd>
      </div>
      <div>
        <dt>뺀 줄</dt>
        <dd className={styles.remove}>−{deletions}</dd>
      </div>
    </dl>
  );
}

const FILE_STATUS_LABELS: Record<string, string> = {
  added: "새 파일",
  removed: "지움",
  modified: "고침",
  renamed: "이름 바꿈",
  copied: "복사",
  changed: "고침",
};

// 파일 하나에서 바뀐 줄. 더한 줄과 뺀 줄을 색으로 가른다
function FileChange({ file }: { file: ChangedFile }) {
  return (
    <details className={styles.file} open>
      <summary className={styles.fileHead}>
        <span className={styles.kind} data-status={file.status}>
          {FILE_STATUS_LABELS[file.status] ?? file.status}
        </span>
        <span className={styles.name}>{file.filename}</span>
        <span className={styles.add} aria-label={`${file.additions}줄 더함`}>
          +{file.additions}
        </span>
        <span className={styles.remove} aria-label={`${file.deletions}줄 뺌`}>
          −{file.deletions}
        </span>
      </summary>
      {file.patch === undefined ? (
        <p className={styles.noPatch}>
          글이 아닌 파일이거나 바뀐 양이 너무 커서 내용을 보여 줄 수 없어요.
        </p>
      ) : (
        <pre className={styles.patch}>
          {file.patch.split("\n").map((line, index) => (
            <span key={index} className={styles.line} data-kind={getLineKind(line)}>
              {line}
              {"\n"}
            </span>
          ))}
        </pre>
      )}
    </details>
  );
}

// 작업 브랜치를 기준 브랜치에 넣는 PR 을 여는 GitHub 화면의 주소
function getNewPullRequestUrl(baseBranch: string, branch: string): string {
  const base = encodeURIComponent(baseBranch);
  const head = encodeURIComponent(branch);
  return `https://github.com/${REPOSITORY}/compare/${base}...${head}?expand=1`;
}

function getLineKind(line: string): string {
  // 몇 번째 줄부터인지 알리는 줄. 예: @@ -1,4 +1,6 @@
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+")) {
    return "add";
  }
  if (line.startsWith("-")) {
    return "remove";
  }
  return "same";
}
