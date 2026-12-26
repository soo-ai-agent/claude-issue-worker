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

// 메뉴 이름과 주소는 여기 한 곳에만 적는다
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

/** 앱 셸입니다. 메뉴와 본문 자리를 그려요. 본문 자리(main)는 여기 하나뿐입니다. */
export function AppLayout(): JSX.Element {
  // 왼쪽 메뉴를 아이콘만 남기고 접었는지. 본문을 넓게 보려고 접는다. 좁은 화면(위쪽 가로 메뉴)에서는 CSS 가 이 값을 쓰지 않는다
  const { isFolded, toggle }: MenuFoldSetting = useMenuFold();
  const foldLabel: string = isFolded ? "메뉴 펴기" : "메뉴 접기";
  const menuRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const mainRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);

  // 해시 주소를 쓰는 라우터라 #main 으로 주소를 바꾸지 않고 본문에 포커스만 옮긴다
  function focusMain(event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    mainRef.current?.focus();
  }

  return (
    <div className={styles.shell} data-folded={isFolded ? "" : undefined}>
      {/* 키보드로 들어온 사람이 메뉴 열세 칸을 건너 바로 본문으로 갈 수 있게 한다. 누르기 전에는 숨어 있다 */}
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
          {/* 접어도 같은 버튼이 그 자리에 남아 키보드 포커스를 잃지 않는다 */}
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
