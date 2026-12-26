import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkspaceChat } from "@/features/workspace/components/workspace-chat/workspace-chat";
import type { Workspace } from "@/types/workspace";

/** 작업 공간의 「대화」 탭 화면입니다. 화면 틀(WorkspaceLayout)이 찾아 둔 작업 공간을 받아 넘겨요. */
export function WorkspaceChatRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  return <WorkspaceChat workspace={workspace} />;
}
