import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { NEW_SKILL_PATH, SETTINGS_SKILLS_PATH, SKILLS_PATH } from "@/config/paths";
import { SkillsConnectionContext, useReadSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { type SettingsFile } from "@/lib/github/settings";
import { PageContainer } from "@/components/layouts/page-container";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

const TABS: SubMenuItem[] = [
  { to: `${SKILLS_PATH}/list`, label: "목록", isActive: isListTab },
  { to: `${SKILLS_PATH}/ontology`, label: "분류" },
  { to: `${SKILLS_PATH}/pulls`, label: "검토 중인 PR" },
  { to: `${SKILLS_PATH}/repo`, label: "저장소" },
];

export function SkillsLayout(): JSX.Element {
  return (
    <PageContainer>
      <SkillsLayoutContent />
    </PageContainer>
  );
}

function SkillsLayoutContent(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const connection: SkillsConnection = useReadSkillsConnection(settingsQuery.data?.values ?? {});
  const { repository }: SkillsConnection = connection;
  const canWrite: boolean = repository.status === "success" && repository.data?.repository.permissions?.push === true;

  return (
    <SkillsConnectionContext.Provider value={connection}>
      <section>
        <PageHeader title="스킬" description="여러 저장소가 함께 쓰는 공유 스킬이에요.">
          <ButtonLink to={SETTINGS_SKILLS_PATH}>늘 읽을 스킬 고르기</ButtonLink>
          {canWrite ? (
            <ButtonLink data-variant="primary" to={NEW_SKILL_PATH}>
              새 스킬
            </ButtonLink>
          ) : (
            <></>
          )}
        </PageHeader>
        <SubMenu items={TABS} />
        {settingsQuery.isPending ? <QueryLoading /> : <></>}
        {settingsQuery.isLoadingError ? <QueryErrorNotice error={settingsQuery.error} /> : <></>}
        {settingsQuery.data !== undefined ? <Outlet /> : <></>}
      </section>
    </SkillsConnectionContext.Provider>
  );
}

function isListTab(pathname: string): boolean {
  const otherTabs: SubMenuItem[] = TABS.filter((tab: SubMenuItem): boolean => tab.isActive === undefined);
  return otherTabs.every((tab: SubMenuItem): boolean => tab.to !== pathname);
}
