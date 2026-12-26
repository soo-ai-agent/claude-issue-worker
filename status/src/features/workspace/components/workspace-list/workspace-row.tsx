import type { JSX } from "react";
import { Link } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { workspacePath } from "@/config/paths";
import { RemoveWorkspaceButton } from "@/features/workspace/components/workspace-list/remove-workspace-button";
import type { ChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import type { Workspace } from "@/types/workspace";

/** 등록한 작업 공간 표의 한 줄입니다. */
export function WorkspaceRow({workspace, change}: { workspace: Workspace; change: ChangeWorkspaces }): JSX.Element {
  return (
    <tr>
      <td><Link className={tableStyles.title} to={workspacePath(workspace.name, "chat")}>{workspace.name}</Link></td>
      <td><span className={tableStyles.code}>{workspace.branch}</span></td>
      <td>
        {workspace.folder === ""
          ? <span className={tableStyles.muted}>저장소 전체</span>
          : <span className={tableStyles.code}>{workspace.folder}</span>}
      </td>
      <td>
        <div className={tableStyles.actions}>
          <RemoveWorkspaceButton workspace={workspace} change={change} />
          <Link to={workspacePath(workspace.name, "chat")}>대화 열기</Link>
        </div>
      </td>
    </tr>
  );
}
