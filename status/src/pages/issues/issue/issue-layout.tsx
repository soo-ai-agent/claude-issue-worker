import type { JSX, ReactNode } from "react";
import { Outlet, type Params, useLocation, useParams } from "react-router-dom";

import { IssueFrame } from "@/features/dashboard/components/issue/issue-frame";
import { RunChecks } from "@/features/editor/components/run-checks";

function renderRerunChecks(pullRequestNumber: number, label: string): ReactNode {
  return <RunChecks pr={pullRequestNumber} label={label} />;
}

export function IssueLayout(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const tab: string | undefined = useLocation().pathname.split("/")[3];
  return (
    <IssueFrame issueNumber={Number(params.issueNumber)} tab={tab} renderRerunChecks={renderRerunChecks}>
      <Outlet />
    </IssueFrame>
  );
}
