import { useOutletContext } from "react-router-dom";

import { WorkspaceFiles } from "@/features/workspace/components/workspace-files/workspace-files";
import type { Workspace } from "@/types/workspace";

export function WorkspaceFilesRoute() {
  const workspace = useOutletContext<Workspace>();
  return <WorkspaceFiles workspace={workspace} />;
}
