// 「스킬」 메뉴의 틀. 연결한 스킬 저장소를 한 번 읽어 아래 탭 화면들과 나눠 쓴다
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { NEW_SKILL_PATH, SETTINGS_PATH, SKILLS_PATH } from "@/config/paths";
import {
  SkillsConnectionContext,
  useReadSkillsConnection,
} from "@/features/skills/hooks/use-skills-connection";
import { settingsFileOptions } from "@/lib/github/settings";

const TABS: SubMenuItem[] = [
  { to: `${SKILLS_PATH}/list`, label: "목록", isActive: isListTab },
  { to: `${SKILLS_PATH}/ontology`, label: "분류" },
  { to: `${SKILLS_PATH}/pulls`, label: "검토 중인 PR" },
  { to: `${SKILLS_PATH}/repo`, label: "저장소" },
];

export function SkillsLayout() {
  const settingsQuery = useQuery(settingsFileOptions());
  const connection = useReadSkillsConnection(settingsQuery.data?.values ?? {});
  const { repository } = connection;
  const canWrite =
    repository.status === "success" && repository.data?.repository.permissions?.push === true;

  return (
    <SkillsConnectionContext.Provider value={connection}>
      <section>
        <PageHeader title="스킬" description="여러 저장소가 함께 쓰는 공유 스킬이에요.">
          <Link className="button" to={`${SETTINGS_PATH}/skills`}>
            역할에 싣기
          </Link>
          {canWrite && (
            <Link className="button" data-variant="primary" to={NEW_SKILL_PATH}>
              새 스킬
            </Link>
          )}
        </PageHeader>
        <SubMenu items={TABS} />
        {settingsQuery.isPending && <QueryLoading />}
        {settingsQuery.isLoadingError && <QueryErrorNotice error={settingsQuery.error} />}
        {settingsQuery.data !== undefined && <Outlet />}
      </section>
    </SkillsConnectionContext.Provider>
  );
}

// 스킬을 보고 고치고 만드는 화면(/skills/common/commit 등)에서도 「목록」 탭을 켜 둔다
function isListTab(pathname: string): boolean {
  const otherTabs = ["ontology", "pulls", "repo"];
  const isOtherTab = otherTabs.some((tab) => pathname.startsWith(`${SKILLS_PATH}/${tab}`));
  return !isOtherTab;
}
