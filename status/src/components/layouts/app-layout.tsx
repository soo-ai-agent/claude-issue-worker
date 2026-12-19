import type { JSX } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { Icon, IconName } from "@/components/ui/icon";
import {
  BRAIN_PATH, EVAL_PATH, HOME_PATH, ISSUES_PATH, REPOSITORY, SETTINGS_PATH, SKILLS_PATH, TOKEN_PATH, WORKSPACE_PATH,
} from "@/config/dashboard";
import { NowBar } from "@/features/dashboard/components/now-bar";
import styles from "@styles/components/layouts/app-layout.module.css";

const MENU: readonly { readonly to: string; readonly label: string; readonly icon: IconName }[] = [
  { to: HOME_PATH, label: "홈", icon: IconName.HOME },
  { to: ISSUES_PATH, label: "이슈", icon: IconName.ISSUES },
  { to: "/runs", label: "실행", icon: IconName.RUNS },
  { to: "/pulls", label: "PR", icon: IconName.PULLS },
  { to: "/timeline", label: "타임라인", icon: IconName.TIMELINE },
  { to: WORKSPACE_PATH, label: "작업 공간", icon: IconName.WORKSPACE },
  { to: BRAIN_PATH, label: "브레인", icon: IconName.BRAIN },
  { to: EVAL_PATH, label: "Eval", icon: IconName.EVAL },
  { to: SKILLS_PATH, label: "스킬", icon: IconName.SKILLS },
  { to: "/automation", label: "자동화", icon: IconName.AUTOMATION },
  { to: SETTINGS_PATH, label: "설정", icon: IconName.SETTINGS },
];

export function AppLayout(): JSX.Element {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{REPOSITORY}</h1>
        <nav className={styles.menu}>
          {MENU.map((item) => (
            <NavLink key={item.to} className={styles.menuLink} to={item.to} end={item.to === HOME_PATH}>
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <nav className={styles.bottom}>
          <NavLink className={styles.menuLink} to={TOKEN_PATH}>
            <Icon name={IconName.TOKEN} />
            토큰
          </NavLink>
        </nav>
      </header>
      <main className={styles.main}>
        <NowBar />
        <Outlet />
      </main>
    </div>
  );
}
