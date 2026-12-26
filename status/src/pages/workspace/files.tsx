import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkspaceFiles } from "@/features/workspace/components/workspace-files/workspace-files";
import type { Workspace } from "@/types/workspace";

export function WorkspaceFilesRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  return <WorkspaceFiles workspace={workspace} />;
}
