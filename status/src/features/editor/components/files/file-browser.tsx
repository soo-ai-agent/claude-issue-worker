import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { FILES_PATH } from "@/config/paths";
import { BranchPicker } from "@/features/editor/components/files/branch-picker";
import { IssueWorkbench } from "@/features/editor/components/files/issue-workbench";
import { Workbench } from "@/features/editor/components/files/workbench";
import { type FileBrowserView, useFileBrowser } from "@/features/editor/hooks/use-file-browser";
import type { FilesParts } from "@/features/editor/types/files-parts";

/**
 * 「파일」 화면의 본문입니다. 위에서 어느 코드를 볼지 고르고, 그 아래에 그 코드의 파일을 열어 보고 고쳐요.
 *
 * 처음에는 기본 브랜치를 보여 주고, 주소의 branch 로 열린 이슈의 작업 브랜치(claude/issue-N)를 고를 수 있어요.
 * 기본 브랜치와 이슈의 작업 브랜치 말고는 열지 않아요. 주소에 아무 브랜치 이름을 적어도 그 이름으로 읽거나 쓰지 않아요.
 */
export function FileBrowser({parts}: { parts: FilesParts }): JSX.Element {
  const view: FileBrowserView = useFileBrowser();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <BranchPicker defaultBranch={view.defaultBranch} branch={view.branch} />
      {/* 브랜치가 바뀌면 그 브랜치의 수정을 새로 읽는다 */}
      {view.isDefault
        ? <Workbench key={view.branch} branch={view.branch} detail={null} parts={parts} />
        : view.issueNumber === null
        ? (
          <EmptyState
            compact
            title="여기서는 볼 수 없는 코드예요."
            description={<><code className="data">{view.branch}</code> 는 기본 코드도, 이슈의 작업 코드도 아니에요.</>}
            action={<Link className="button" to={FILES_PATH}>기본 코드 보기</Link>}
          />
        )
        : <IssueWorkbench key={view.branch} issueNumber={view.issueNumber} parts={parts} />}
    </>
  );
}
