import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkspaceChanges } from "@/features/workspace/components/workspace-changes/workspace-changes";
import type { Workspace } from "@/types/workspace";

/** 작업 공간의 「변경분」 탭 화면입니다. 화면 틀(WorkspaceLayout)이 찾아 둔 작업 공간을 받아 넘겨요. */
export function WorkspaceChangesRoute(): JSX.Element {
  const workspace: Workspace = useOutletContext<Workspace>();
  return <WorkspaceChanges workspace={workspace} />;
}
