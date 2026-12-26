import type { JSX, ReactNode } from "react";
import { Outlet, type Params, useParams } from "react-router-dom";

import { WorkspaceFrame } from "@/features/workspace/components/workspace-frame/workspace-frame";
import type { Workspace } from "@/types/workspace";

// 탭 화면은 작업 공간을 Outlet context 로 받는다. 탭마다 목록을 다시 받으면 탭을 오갈 때 요청이 늘어서다
function renderTab(workspace: Workspace): ReactNode {
  return <Outlet context={workspace} />;
}

/** 작업 공간 하나의 화면 틀입니다. 주소의 이름을 읽어 넘기고, 탭 화면을 그 안에 그려요. */
export function WorkspaceLayout(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  // 이름이 없는 주소로는 이 화면이 열리지 않는다(route 가 :workspaceName 을 요구한다). 빈 이름은 「목록에 없는 작업」으로 그려진다
  return <WorkspaceFrame workspaceName={params.workspaceName ?? ""}>{renderTab}</WorkspaceFrame>;
}
