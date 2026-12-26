import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkspaceChanges } from "@/features/workspace/components/workspace-changes/workspace-changes";
import type { Workspace } from "@/types/workspace";

export function WorkspaceChangesRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  return <WorkspaceChanges workspace={workspace} />;
}
