import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { SETTINGS_PATH } from "@/config/dashboard";
import styles from "@styles/app/routes/settings/settings.module.css";

const SECTIONS: readonly (readonly [string, string])[] = [
  ["system", "시스템"],
  ["agent", "에이전트"],
  ["project", "대상 프로젝트"],
  ["automation", "이슈 자동화"],
  ["skills", "스킬"],
  ["mcp", "MCP 서버"],
];

export function SettingsLayout(): JSX.Element {
  const items: SubMenuItem[] = SECTIONS.map(([section, label]: readonly [string, string]): SubMenuItem => {
    return { to: `${SETTINGS_PATH}/${section}`, label: label };
  });
  return (
    <section>
      <PageHeader title="설정" description="엔진이 읽는 설정을 구획별로 고치는 곳이에요. 저장하면 작업 저장소에 커밋돼요.">{null}</PageHeader>
      <SubMenu items={items} />
      {/* 설정 칸은 읽기 좋은 폭(--content-max)까지만 넓힌다 */}
      <div className={styles.content}>
        <Outlet />
      </div>
    </section>
  );
}
