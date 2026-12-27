import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { FILES_PATH } from "@/config/paths";
import { BranchPicker } from "@/features/editor/components/files/branch-picker";
import { IssueWorkbench } from "@/features/editor/components/files/issue-workbench";
import { Workbench } from "@/features/editor/components/files/workbench";
import { useFileBrowser } from "@/features/editor/hooks/use-file-browser";
import type { FilesParts } from "@/features/editor/types/files-parts";

export function FileBrowser({ parts }: { parts: FilesParts }) {
  const view = useFileBrowser();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <BranchPicker defaultBranch={view.defaultBranch} branch={view.branch} />
      {view.isDefault && (
        <Workbench key={view.branch} branch={view.branch} detail={null} parts={parts} />
      )}
      {!view.isDefault && view.issueNumber !== null && (
        <IssueWorkbench key={view.branch} issueNumber={view.issueNumber} parts={parts} />
      )}
      {!view.isDefault && view.issueNumber === null && (
        <EmptyState
          compact
          title="여기서는 볼 수 없는 코드예요."
          description={
            <>
              <code className="data">{view.branch}</code> 는 기본 코드도, 이슈의 작업 코드도
              아니에요.
            </>
          }
          action={
            <Link className="button" to={FILES_PATH}>
              기본 코드 보기
            </Link>
          }
        />
      )}
    </>
  );
}
