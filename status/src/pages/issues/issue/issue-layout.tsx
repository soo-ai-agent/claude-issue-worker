import type { JSX, ReactNode } from "react";
import { Outlet, type Params, useLocation, useParams } from "react-router-dom";

import { IssueFrame } from "@/features/dashboard/components/issue/issue-frame";
import { RunChecks } from "@/features/editor/components/run-checks";

// 「테스트와 리뷰 다시 돌리기」 버튼은 editor 기능의 것이다. 이슈 틀(dashboard)에는 화면이 이어 준다
function renderRerunChecks(pullRequestNumber: number, label: string, isRecommended: boolean): ReactNode {
  return <RunChecks pr={pullRequestNumber} label={label} isPrimary={isRecommended} />;
}

export function IssueLayout(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  // 주소는 /issues/번호/탭 이고, 커밋 탭은 그 뒤에 커밋 번호가 더 붙는다
  const tab: string | undefined = useLocation().pathname.split("/")[3];
  // 주소의 조각은 늘 문자열로 들어온다
  return (
    <IssueFrame issueNumber={Number(params.issueNumber)} tab={tab} renderRerunChecks={renderRerunChecks}>
      <Outlet />
    </IssueFrame>
  );
}
