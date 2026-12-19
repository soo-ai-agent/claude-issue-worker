import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SKILLS_PATH } from "@/config/dashboard";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { type SkillsSource, useSkillsSource } from "@/features/settings/hooks/use-skills-source";
import type { SkillsOutlet } from "@/features/settings/types/skills-outlet";

const SKILLS_TABS: readonly (readonly [string, string])[] = [
  ["list", "목록"],
  ["pulls", "검토 중인 PR"],
  ["repo", "저장소"],
];

const ITEMS: readonly SubMenuItem[] = SKILLS_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
  return { to: `${SKILLS_PATH}/${tab}`, label: label };
});

export function SkillsLayout(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const values: Readonly<Record<string, string>> = settingsQuery.data?.values ?? {};
  const source: SkillsSource = useSkillsSource(values);
  let body: JSX.Element;
  if (settingsQuery.isPending) {
    body = <QueryLoading />;
  } else if (settingsQuery.isLoadingError) {
    body = <QueryErrorNotice error={settingsQuery.error} />;
  } else {
    body = <Outlet context={{ values: values, source: source } satisfies SkillsOutlet} />;
  }
  return (
    <section>
      <PageHeader
        title="스킬"
        description="여러 작업 저장소가 함께 쓰는 공유 스킬을 보고, 만들고, 고쳐요. 바꾼 것은 스킬 저장소에 PR 로 올려요."
      >
        {null}
      </PageHeader>
      <SubMenu items={ITEMS} />
      {body}
    </section>
  );
}
