import type { JSX } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { HOME_PATH, REPOSITORY } from "@/config/dashboard";
import styles from "@styles/components/layouts/app-layout.module.css";

export function AppLayout(): JSX.Element {
  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>{REPOSITORY}</h1>
        <nav className={styles.menu}>
          <NavLink className={styles.menuLink} to={HOME_PATH} end>홈</NavLink>
          <NavLink className={styles.menuLink} to="/board">보드</NavLink>
          <NavLink className={styles.menuLink} to="/timeline">타임라인</NavLink>
          <NavLink className={styles.menuLink} to="/control">조작</NavLink>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
