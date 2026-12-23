import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { NEW_SKILL_PATH, SKILLS_PATH } from "@/config/dashboard";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { useSkillsSource } from "@/features/settings/hooks/use-skills-source";
import type { SkillsOutlet } from "@/features/settings/types/skills-outlet";
import type { SkillsSource } from "@/features/settings/types/skills-source";

const SKILLS_TABS: readonly (readonly [string, string])[] = [
  ["list", "목록"],
  ["ontology", "분류"],
  ["pulls", "검토 중인 PR"],
  ["repo", "저장소"],
];

const ITEMS: readonly SubMenuItem[] = SKILLS_TABS.map(([tab, label]: readonly [string, string]): SubMenuItem => {
  return { to: `${SKILLS_PATH}/${tab}`, label: label };
}).map((item: SubMenuItem, index: number): SubMenuItem => index > 0 ? item : {
  ...item,
  // 새 스킬과 스킬 상세·고치기 화면은 목록에서 들어가므로 목록 탭을 밝힌다
  isActive: (pathname: string): boolean => !SKILLS_TABS.slice(1).some(([tab]) => pathname.startsWith(`${SKILLS_PATH}/${tab}`)),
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
  // 저장소에 쓸 수 있을 때만 새 스킬을 올릴 수 있다. 읽기만 되면 목록 화면에서 까닭을 알린다
  const canWrite: boolean = source.repositoryQuery.data?.repository.permissions?.push === true;
  return (
    <section>
      <PageHeader
        title="스킬"
        description="여러 작업 저장소가 함께 쓰는 공유 스킬을 보고, 만들고, 고쳐요. 바꾼 것은 스킬 저장소에 PR 로 올려요."
      >
        {canWrite ? <Link className="button" data-variant="primary" to={NEW_SKILL_PATH}>새 스킬</Link> : null}
      </PageHeader>
      <SubMenu items={ITEMS} />
      {body}
    </section>
  );
}
