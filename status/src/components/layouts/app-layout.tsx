import { type JSX, type MouseEvent, type RefObject, useRef } from "react";
import { Outlet } from "react-router-dom";

import { MenuLink } from "@/components/layouts/menu-link";
import { ThemeSwitch } from "@/components/layouts/theme-switch";
import { Button } from "@/components/ui/button";
import { Icon, IconName } from "@/components/ui/icon";
import { REPOSITORY } from "@/config/dashboard";
import { AUTOMATION_PATH, BRAIN_PATH, EVAL_PATH, FILES_PATH, HOME_PATH, HOW_PATH, ISSUES_PATH, LOGS_PATH, SETTINGS_PATH, SKILLS_PATH, TESTS_PATH, TIMELINE_PATH, TOKEN_PATH, WORKSPACE_PATH } from "@/config/paths";
import { useMenuFold } from "@/stores/menu-fold";
import type { MenuFoldSetting } from "@/stores/use-menu-folded";
import styles from "./app-layout.module.css";

interface MenuItem {
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
}

const MENU: readonly MenuItem[] = [
  { to: HOME_PATH, label: "홈", icon: IconName.HOME },
  { to: ISSUES_PATH, label: "이슈", icon: IconName.ISSUES },
  { to: LOGS_PATH, label: "로그", icon: IconName.LOGS },
  { to: TIMELINE_PATH, label: "타임라인", icon: IconName.TIMELINE },
  { to: FILES_PATH, label: "파일", icon: IconName.FILES },
  { to: WORKSPACE_PATH, label: "대화로 작업", icon: IconName.WORKSPACE },
  { to: BRAIN_PATH, label: "브레인", icon: IconName.BRAIN },
  { to: EVAL_PATH, label: "Eval", icon: IconName.EVAL },
  { to: TESTS_PATH, label: "E2E 테스트", icon: IconName.TESTS },
  { to: SKILLS_PATH, label: "스킬", icon: IconName.SKILLS },
  { to: AUTOMATION_PATH, label: "자동화", icon: IconName.AUTOMATION },
  { to: HOW_PATH, label: "동작 방식", icon: IconName.HOW },
  { to: SETTINGS_PATH, label: "설정", icon: IconName.SETTINGS },
];

export function AppLayout(): JSX.Element {
  const { isFolded, toggle }: MenuFoldSetting = useMenuFold();
  const foldLabel: string = isFolded ? "메뉴 펴기" : "메뉴 접기";
  const menuRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const mainRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);

  function focusMain(event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    mainRef.current?.focus();
  }

  return (
    <div className={styles.shell} data-folded={isFolded ? "" : undefined}>
      <a className={styles.skipLink} href="#main" onClick={focusMain}>본문으로 건너뛰기</a>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <span className={styles.product}>Claude 대시보드</span>
          <span className={styles.repository}>{REPOSITORY}</span>
        </h1>
        <nav ref={menuRef} id="main-menu" className={styles.menu} aria-label="주 메뉴">
          {MENU.map((item: MenuItem): JSX.Element => (
            <MenuLink key={item.to} to={item.to} label={item.label} icon={item.icon} isEnd={item.to === HOME_PATH} menuRef={menuRef} />
          ))}
        </nav>
        <div className={styles.bottom}>
          <ThemeSwitch />
          <MenuLink to={TOKEN_PATH} label="토큰" icon={IconName.TOKEN} />
          <Button
            className={styles.foldButton}
            aria-expanded={!isFolded}
            aria-controls="main-menu"
            title={isFolded ? foldLabel : undefined}
            onClick={toggle}
          >
            <Icon name={isFolded ? IconName.UNFOLD : IconName.FOLD} />
            <span className={styles.menuText}>{foldLabel}</span>
          </Button>
        </div>
      </header>
      <main ref={mainRef} id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
