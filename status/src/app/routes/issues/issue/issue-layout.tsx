import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Outlet, useParams } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { issuePath } from "@/config/dashboard";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueDetail } from "@/types/dashboard";

const ISSUE_TABS: readonly (readonly [string, string])[] = [
  ["overview", "개요"],
  ["edit", "고치기"],
  ["plan", "계획"],
  ["prompt", "프롬프트"],
  ["work", "작업"],
  ["activity", "활동"],
  ["test", "테스트"],
  ["review", "리뷰"],
  ["timeline", "타임라인"],
];

export function IssueLayout(): JSX.Element {
  const params = useParams();
  // 주소의 조각은 늘 문자열로 들어온다
  const issueNumber: number = Number(params.issueNumber);
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  if (detailQuery.isLoadingError) {
    return <QueryErrorNotice error={detailQuery.error} />;
  }

  const detail: IssueDetail = detailQuery.data;
  const items: SubMenuItem[] = ISSUE_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
    return { to: issuePath(issueNumber, tab), label: label };
  });
  return (
    <>
      <SubMenu items={items} />
      <RefetchFailure isRefetchError={detailQuery.isRefetchError} />
      <h2><a href={detail.issue.html_url}>#{detail.issue.number}</a> {detail.issue.title}</h2>
      <Outlet context={detail} />
    </>
  );
}
