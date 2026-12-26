import type { JSX, ReactNode } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssuePullRequest } from "@/features/dashboard/components/issue/issue-pull-request";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import { ImpactSection } from "@/features/impact/components/impact-section";
import type { IssueDetail } from "@/types/issue-detail";

function renderUncheckedNotice(detail: IssueDetail, sha: string): ReactNode {
  return <UncheckedNotice detail={detail} sha={sha} isMine={false} />;
}

function renderImpact(pullRequestNumber: number, headSha: string, isOpen: boolean): ReactNode {
  return <ImpactSection pr={pullRequestNumber} headSha={headSha} isOpen={isOpen} />;
}

export function IssuePullRequestRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssuePullRequest issueNumber={Number(params.issueNumber)} renderUncheckedNotice={renderUncheckedNotice} renderImpact={renderImpact} />;
}
