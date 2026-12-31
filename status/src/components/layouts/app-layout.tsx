import { type MouseEvent, useEffect, useRef, type JSX, type RefObject } from "react";
import { matchPath, NavLink, Outlet, useLocation, type PathMatch, type PathParam } from "react-router";

import { Button } from "@/components/ui/button";
import { Icon, IconName } from "@/components/ui/icon";
import { parseIssueNumber, REPOSITORY } from "@/config/dashboard";
import { AUTOMATION_PATH, BRAIN_PATH, EVAL_PATH, FILES_PATH, HOME_PATH, HOW_PATH, ISSUES_PATH, LOGS_PATH, SETTINGS_PATH, SKILLS_PATH, TESTS_PATH, TIMELINE_PATH, TOKEN_PATH } from "@/config/paths";
import { ThemeMode } from "@/lib/theme";
import { useMenuFold, type MenuFold } from "@/stores/menu-fold";
import { useTheme, type Theme } from "@/stores/theme";
import styles from "./app-layout.module.css";
import { scrollToCurrentLink } from "./scroll-to-current-link";
import baseStyles from "@/components/ui/base.module.css";

// index.html 의 <title> 과 같은 글이어야 한다
const PRODUCT_NAME: string = "Claude 대시보드";

interface MenuItem {
  to: string;
  label: string;
  icon: IconName;
}

interface MenuGroup {
  label: string;
  items: MenuItem[];
}

const MENU: MenuGroup[] = [
  {
    label: "작업",
    items: [
      { to: HOME_PATH, label: "홈", icon: IconName.HOME },
      { to: ISSUES_PATH, label: "이슈", icon: IconName.ISSUES },
      { to: FILES_PATH, label: "파일", icon: IconName.FILES },
    ],
  },
  {
    label: "기록",
    items: [
      { to: LOGS_PATH, label: "로그", icon: IconName.LOGS },
      { to: TIMELINE_PATH, label: "타임라인", icon: IconName.TIMELINE },
    ],
  },
  {
    label: "품질과 지식",
    items: [
      { to: TESTS_PATH, label: "E2E 테스트", icon: IconName.TESTS },
      { to: EVAL_PATH, label: "Eval", icon: IconName.EVAL },
      { to: SKILLS_PATH, label: "스킬", icon: IconName.SKILLS },
      { to: BRAIN_PATH, label: "브레인", icon: IconName.BRAIN },
    ],
  },
  {
    label: "관리",
    items: [
      { to: AUTOMATION_PATH, label: "자동화", icon: IconName.AUTOMATION },
      { to: SETTINGS_PATH, label: "설정", icon: IconName.SETTINGS },
      { to: HOW_PATH, label: "동작 방식", icon: IconName.HOW },
    ],
  },
];

interface AppLayoutProps {
  todoCount: number;
}

export function AppLayout({ todoCount }: AppLayoutProps): JSX.Element {
  const { isFolded, toggle }: MenuFold = useMenuFold();
  const { pathname } = useLocation();
  const foldLabel: "메뉴 펴기" | "메뉴 접기" = isFolded ? "메뉴 펴기" : "메뉴 접기";
  const menuRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const mainRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);

  useEffect((): void => scrollToCurrentLink(menuRef.current), [pathname]);

  // 주소가 # 뒤에 있어서 #main 으로 옮기면 화면 주소가 바뀐다
  function focusMain(event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    mainRef.current?.focus();
  }

  return (
    <div className={styles.shell} data-folded={isFolded ? "" : undefined}>
      {/* React 가 <head> 의 index.html 제목 앞에 넣어서 이 제목이 보인다 */}
      <title>{makeTabTitle(pathname, todoCount)}</title>
      <a className={styles.skipLink} href="#main" onClick={focusMain}>
        본문으로 건너뛰기
      </a>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <span className={styles.product}>{PRODUCT_NAME}</span>
          <span className={styles.repository}>{REPOSITORY}</span>
        </h1>
        <nav ref={menuRef} id="main-menu" className={styles.menu} aria-label="주 메뉴">
          {MENU.map(
            (group: MenuGroup, index: number): JSX.Element => (
              <div key={group.label} className={styles.menuGroup} role="group" aria-label={group.label}>
                {index > 0 ? (
                  <span className={styles.groupLabel} aria-hidden="true">
                    {group.label}
                  </span>
                ) : (
                  <></>
                )}
                {group.items.map((item: MenuItem): JSX.Element => {
                  const isHome: boolean = item.to === HOME_PATH;
                  return <MenuLink key={item.to} to={item.to} label={item.label} icon={item.icon} isEnd={isHome} todoCount={isHome ? todoCount : 0} />;
                })}
              </div>
            ),
          )}
        </nav>
        <div className={styles.bottom}>
          <ThemeSwitch />
          <MenuLink to={TOKEN_PATH} label="토큰" icon={IconName.TOKEN} />
          <Button className={styles.foldButton} aria-expanded={!isFolded} aria-controls="main-menu" title={isFolded ? foldLabel : undefined} onClick={toggle}>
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

interface MenuLinkProps {
  to: string;
  label: string;
  icon: IconName;
  isEnd?: boolean;
  todoCount?: number;
}

function MenuLink({ to, label, icon, isEnd = false, todoCount = 0 }: MenuLinkProps): JSX.Element {
  const { isFolded }: MenuFold = useMenuFold();
  return (
    <NavLink className={styles.menuLink} to={to} end={isEnd} title={isFolded ? label : undefined}>
      <Icon name={icon} />
      <span className={styles.menuText}>{label}</span>
      {todoCount > 0 ? (
        <>
          {/* 접힌 띠에서는 .menuText 가 숨으므로 숫자를 그 밖에 그린다 */}
          <span className={styles.menuCount} aria-hidden="true">
            {todoCount}
          </span>
          <span className={baseStyles.srOnly}> 할 일 {todoCount}개</span>
        </>
      ) : (
        <></>
      )}
    </NavLink>
  );
}

const THEME_OPTIONS = [
  { mode: ThemeMode.SYSTEM, label: "시스템" },
  { mode: ThemeMode.LIGHT, label: "밝게" },
  { mode: ThemeMode.DARK, label: "어둡게" },
];

function ThemeSwitch(): JSX.Element {
  const { mode, setMode }: Theme = useTheme();
  return (
    <fieldset className={styles.theme}>
      <legend className={styles.themeLabel}>화면 테마</legend>
      <div className={styles.themeOptions}>
        {THEME_OPTIONS.map(
          (option): JSX.Element => (
            <label key={option.mode} className={styles.themeOption}>
              <input type="radio" name="theme" value={option.mode} checked={mode === option.mode} onChange={(): void => setMode(option.mode)} />
              {option.label}
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}

function makeTabTitle(pathname: string, todoCount: number): string {
  let title: string = PRODUCT_NAME;
  const menuItem: MenuItem | undefined = findMenuItem(pathname);
  if (menuItem !== undefined) {
    title = `${menuItem.label} · ${title}`;
  }
  const issueNumber: number | null = findIssueNumberInPath(pathname);
  if (issueNumber !== null) {
    title = `#${issueNumber} · ${title}`;
  }
  if (todoCount > 0) {
    title = `(${todoCount}) ${title}`;
  }
  return title;
}

function findMenuItem(pathname: string): MenuItem | undefined {
  const items: MenuItem[] = MENU.flatMap((group: MenuGroup): MenuItem[] => group.items);
  return items.find((item: MenuItem): boolean => {
    const isEnd: boolean = item.to === HOME_PATH;
    return matchPath({ path: item.to, end: isEnd }, pathname) !== null;
  });
}

function findIssueNumberInPath(pathname: string): number | null {
  const match: PathMatch<PathParam<"/issues/:issueNumber/*">> | null = matchPath(`${ISSUES_PATH}/:issueNumber/*`, pathname);
  return parseIssueNumber(match?.params.issueNumber);
}
