import { useOutletContext } from "react-router-dom";

import { WorkspaceChanges } from "@/features/workspace/components/workspace-changes/workspace-changes";
import type { Workspace } from "@/types/workspace";

export function WorkspaceChangesRoute() {
  const workspace = useOutletContext<Workspace>();
  return <WorkspaceChanges workspace={workspace} />;
}
