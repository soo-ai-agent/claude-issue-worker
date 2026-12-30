import { type MouseEvent, type RefObject, useEffect, useRef } from "react";
import { matchPath, NavLink, Outlet, useLocation, useMatch } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Icon, IconName } from "@/components/ui/icon";
import { findIssueNumber, REPOSITORY } from "@/config/dashboard";
import {
  AUTOMATION_PATH,
  BRAIN_PATH,
  EVAL_PATH,
  FILES_PATH,
  HOME_PATH,
  HOW_PATH,
  ISSUES_PATH,
  LOGS_PATH,
  SETTINGS_PATH,
  SKILLS_PATH,
  TESTS_PATH,
  TIMELINE_PATH,
  TOKEN_PATH,
  WORKSPACE_PATH,
} from "@/config/paths";
import { ThemeMode } from "@/lib/theme";
import { useMenuFold } from "@/stores/menu-fold";
import { useTheme } from "@/stores/theme";
import styles from "./app-layout.module.css";

// index.html 의 <title> 과 같은 글이어야 한다
const PRODUCT_NAME = "Claude 대시보드";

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
      { to: WORKSPACE_PATH, label: "대화로 작업", icon: IconName.WORKSPACE },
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

export function AppLayout({ todoCount }: AppLayoutProps) {
  const { isFolded, toggle } = useMenuFold();
  const { pathname } = useLocation();
  const foldLabel = isFolded ? "메뉴 펴기" : "메뉴 접기";
  const menuRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  // 주소가 # 뒤에 있어서 #main 으로 옮기면 화면 주소가 바뀐다
  function focusMain(event: MouseEvent<HTMLAnchorElement>) {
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
          {MENU.map((group, index) => (
            <div
              key={group.label}
              className={styles.menuGroup}
              role="group"
              aria-label={group.label}
            >
              {index > 0 && (
                <span className={styles.groupLabel} aria-hidden="true">
                  {group.label}
                </span>
              )}
              {group.items.map((item) => {
                const isHome = item.to === HOME_PATH;
                return (
                  <MenuLink
                    key={item.to}
                    to={item.to}
                    label={item.label}
                    icon={item.icon}
                    isEnd={isHome}
                    todoCount={isHome ? todoCount : 0}
                    menuRef={menuRef}
                  />
                );
              })}
            </div>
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

interface MenuLinkProps {
  to: string;
  label: string;
  icon: IconName;
  isEnd?: boolean;
  todoCount?: number;
  menuRef?: RefObject<HTMLElement | null>;
}

function MenuLink({ to, label, icon, isEnd = false, todoCount = 0, menuRef }: MenuLinkProps) {
  const { isFolded } = useMenuFold();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  const isCurrent = useMatch({ path: to, end: isEnd }) !== null;

  useEffect(() => {
    const menu = menuRef?.current;
    const link = linkRef.current;
    if (!isCurrent || !menu || !link) {
      return;
    }
    const menuBox = menu.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    menu.scrollLeft += linkBox.left - menuBox.left - (menuBox.width - linkBox.width) / 2;
  }, [isCurrent, pathname, menuRef]);

  return (
    <NavLink
      ref={linkRef}
      className={styles.menuLink}
      to={to}
      end={isEnd}
      title={isFolded ? label : undefined}
    >
      <Icon name={icon} />
      <span className={styles.menuText}>{label}</span>
      {todoCount > 0 && (
        <>
          {/* 접힌 띠에서는 .menuText 가 숨으므로 숫자를 그 밖에 그린다 */}
          <span className={styles.menuCount} aria-hidden="true">
            {todoCount}
          </span>
          <span className="sr-only"> 할 일 {todoCount}개</span>
        </>
      )}
    </NavLink>
  );
}

const THEME_OPTIONS = [
  { mode: ThemeMode.SYSTEM, label: "시스템" },
  { mode: ThemeMode.LIGHT, label: "밝게" },
  { mode: ThemeMode.DARK, label: "어둡게" },
];

function ThemeSwitch() {
  const { mode, setMode } = useTheme();
  return (
    <fieldset className={styles.theme}>
      <legend className={styles.themeLabel}>화면 테마</legend>
      <div className={styles.themeOptions}>
        {THEME_OPTIONS.map((option) => (
          <label key={option.mode} className={styles.themeOption}>
            <input
              type="radio"
              name="theme"
              value={option.mode}
              checked={mode === option.mode}
              onChange={() => setMode(option.mode)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function makeTabTitle(pathname: string, todoCount: number): string {
  let title = PRODUCT_NAME;
  const menuItem = findMenuItem(pathname);
  if (menuItem !== undefined) {
    title = `${menuItem.label} · ${title}`;
  }
  const issueNumber = findIssueNumberInPath(pathname);
  if (issueNumber !== null) {
    title = `#${issueNumber} · ${title}`;
  }
  if (todoCount > 0) {
    title = `(${todoCount}) ${title}`;
  }
  return title;
}

function findMenuItem(pathname: string): MenuItem | undefined {
  const items = MENU.flatMap((group) => group.items);
  return items.find((item) => {
    const isEnd = item.to === HOME_PATH;
    return matchPath({ path: item.to, end: isEnd }, pathname) !== null;
  });
}

function findIssueNumberInPath(pathname: string): number | null {
  const match = matchPath(`${ISSUES_PATH}/:issueNumber/*`, pathname);
  if (match === null) {
    return null;
  }
  // 이슈 번호로 볼 수 있는지는 라우터(app/router.tsx)와 같은 함수로 확인한다
  return findIssueNumber(`claude/issue-${match.params.issueNumber}`);
}
