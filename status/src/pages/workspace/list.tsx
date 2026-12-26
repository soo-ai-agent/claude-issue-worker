import type { JSX } from "react";

import { WorkspaceList } from "@/features/workspace/components/workspace-list/workspace-list";

/** 「대화로 작업」의 첫 화면입니다. 등록한 작업 공간을 보고 새로 등록해요. */
export function WorkspaceListRoute(): JSX.Element {
  return <WorkspaceList />;
}
