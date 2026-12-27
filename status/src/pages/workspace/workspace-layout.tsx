import type { ReactNode } from "react";
import { Outlet, useParams } from "react-router-dom";

import { WorkspaceFrame } from "@/features/workspace/components/workspace-frame/workspace-frame";
import type { Workspace } from "@/types/workspace";

function renderTab(workspace: Workspace): ReactNode {
  return <Outlet context={workspace} />;
}

export function WorkspaceLayout() {
  const params = useParams();
  return <WorkspaceFrame workspaceName={params.workspaceName ?? ""}>{renderTab}</WorkspaceFrame>;
}
