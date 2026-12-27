import { Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import { SETTINGS_PATH } from "@/config/paths";
import styles from "@/features/settings/components/settings.module.css";

const TABS = [
  { to: `${SETTINGS_PATH}/system`, label: "시스템" },
  { to: `${SETTINGS_PATH}/agent`, label: "에이전트" },
  { to: `${SETTINGS_PATH}/project`, label: "대상 프로젝트" },
  { to: `${SETTINGS_PATH}/automation`, label: "이슈 자동화" },
  { to: `${SETTINGS_PATH}/skills`, label: "스킬" },
  { to: `${SETTINGS_PATH}/mcp`, label: "MCP 서버" },
];

export function SettingsLayout() {
  return (
    <section>
      <PageHeader title="설정" description="저장하면 작업 저장소에 커밋돼요." />
      <SubMenu items={TABS} />
      <div className={styles.content}>
        <Outlet />
      </div>
    </section>
  );
}
