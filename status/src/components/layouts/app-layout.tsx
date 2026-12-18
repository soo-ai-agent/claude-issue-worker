import type { JSX } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { HOME_PATH, ISSUES_PATH, REPOSITORY, TOKEN_PATH } from "@/config/dashboard";
import styles from "@styles/components/layouts/app-layout.module.css";

export function AppLayout(): JSX.Element {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <h1 className={styles.title}>{REPOSITORY}</h1>
        <nav className={styles.menu}>
          <NavLink className={styles.menuLink} to={HOME_PATH} end>홈</NavLink>
          <NavLink className={styles.menuLink} to={ISSUES_PATH}>이슈</NavLink>
          <NavLink className={styles.menuLink} to="/runs">실행</NavLink>
          <NavLink className={styles.menuLink} to="/pulls">PR</NavLink>
          <NavLink className={styles.menuLink} to="/timeline">타임라인</NavLink>
          <NavLink className={styles.menuLink} to="/automation">자동화</NavLink>
          <NavLink className={styles.menuLink} to={TOKEN_PATH}>토큰</NavLink>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
