import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { DRAFTS_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH } from "@/config/paths";
import { type IssuesHeaderView, useIssuesHeader } from "@/features/dashboard/hooks/use-issues-header";

/** 탭 글자 뒤에 개수를 붙입니다. 0 이면 붙이지 않아 조용히 둡니다. */
function withCount(label: string, count: number): string {
  return count === 0 ? label : `${label} ${count}`;
}

/** 이슈 메뉴의 머리말과 탭입니다. 사람이 볼 이슈와 이어 할 초안의 수를 탭에 보여, 다른 탭을 보다가도 놓치지 않게 해요. */
export function IssuesHeader(): JSX.Element {
  const view: IssuesHeaderView = useIssuesHeader();
  const menu: readonly SubMenuItem[] = [
    { to: ISSUES_PATH, label: "목록" },
    // 단계 하나를 보는 화면(/issues/flow/<단계>)도 이 탭 아래다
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
