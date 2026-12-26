import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkspaceChat } from "@/features/workspace/components/workspace-chat/workspace-chat";
import type { Workspace } from "@/types/workspace";

export function WorkspaceChatRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  return <WorkspaceChat workspace={workspace} />;
}
