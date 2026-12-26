import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { SKILLS_PATH } from "@/config/paths";
import { SkillsConnectionProvider } from "@/features/skills/components/skills-connection-provider";
import { SkillsHeader } from "@/features/skills/components/skills-header";
import { SkillsSettingsGate } from "@/features/skills/components/skills-settings-gate";

// 새 스킬과 스킬 상세·고치기 화면은 목록에서 들어가므로, 다른 탭의 주소가 아니면 목록 탭을 밝힌다
function isListTab(pathname: string): boolean {
  return !["ontology", "pulls", "repo"].some((tab: string): boolean => pathname.startsWith(`${SKILLS_PATH}/${tab}`));
}

const ITEMS: readonly SubMenuItem[] = [
  { to: `${SKILLS_PATH}/list`, label: "목록", isActive: isListTab },
  { to: `${SKILLS_PATH}/ontology`, label: "분류" },
  { to: `${SKILLS_PATH}/pulls`, label: "검토 중인 PR" },
  { to: `${SKILLS_PATH}/repo`, label: "저장소" },
];

export function SkillsLayout(): JSX.Element {
  return (
    <SkillsConnectionProvider>
      <section>
        <SkillsHeader />
        <SubMenu items={ITEMS} />
        <SkillsSettingsGate>
          <Outlet />
        </SkillsSettingsGate>
      </section>
    </SkillsConnectionProvider>
  );
}
