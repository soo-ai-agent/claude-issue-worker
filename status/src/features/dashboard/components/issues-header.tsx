import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { DRAFTS_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH } from "@/config/paths";
import { type IssuesHeaderView, useIssuesHeader } from "@/features/dashboard/hooks/use-issues-header";

function withCount(label: string, count: number): string {
  return count === 0 ? label : `${label} ${count}`;
}

export function IssuesHeader(): JSX.Element {
  const view: IssuesHeaderView = useIssuesHeader();
  const menu: readonly SubMenuItem[] = [
    { to: ISSUES_PATH, label: "목록" },
    { to: ISSUES_FLOW_PATH, label: "단계별 흐름", isActive: (pathname: string): boolean => pathname.startsWith(ISSUES_FLOW_PATH) },
    { to: ISSUES_PERSON_PATH, label: withCount("사람 확인 필요", view.personCount) },
    { to: DRAFTS_PATH, label: withCount("초안 대화", view.openDraftCount) },
  ];
  return (
    <>
      <PageHeader title="이슈" description={view.summary}>
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={menu} />
    </>
  );
}
