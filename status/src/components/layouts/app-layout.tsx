// 모든 화면의 바깥 틀. 왼쪽에 메뉴와 테마 고르기를, 오른쪽에 주소에 맞는 화면을 놓는다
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

// index.html 의 <title> 과 같은 글이어야 한다. 앱이 뜨기 전에는 그 제목이 보인다
const PRODUCT_NAME = "Claude 대시보드";

interface MenuItem {
  to: string;
  label: string;
  icon: IconName;
}

interface MenuGroup {
  // 화면 낭독기가 읽는 묶음 이름. 맨 위 묶음의 이름은 화면에 적지 않는다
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
  // 사람이 할 일의 수. 「홈」 칸 옆과 브라우저 탭 제목에 적는다. 없거나 아직 모르면 0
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
      {/* 브라우저 탭의 제목. React 가 <head> 로 옮겨 index.html 의 제목 앞에 두므로 이 제목이 보인다 */}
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
                    // 할 일 수는 「홈」에 단다. 누르면 그 일들이 「내가 할 일」로 맨 위에 나온다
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
  // true 면 주소가 똑같을 때만 지금 화면으로 본다. 홈(/)은 모든 주소의 앞부분이라 이것이 필요하다
  isEnd?: boolean;
  // 이 칸에 들어가면 보이는 사람이 할 일의 수. 0 이면 그리지 않는다
  todoCount?: number;
  menuRef?: RefObject<HTMLElement | null>;
}

function MenuLink({ to, label, icon, isEnd = false, todoCount = 0, menuRef }: MenuLinkProps) {
  const { isFolded } = useMenuFold();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  const isCurrent = useMatch({ path: to, end: isEnd }) !== null;

  // 메뉴가 옆으로 길게 놓이는 좁은 화면에서, 지금 화면의 메뉴가 가운데 보이게 넘긴다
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
          {/* 접힌 띠에서도 보이게 숫자는 이름(.menuText) 밖에 그린다. 화면 낭독기는 숫자 대신 뒤의 글을 읽는다 */}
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

// 브라우저 탭에 적을 제목. 예: (2) #12 · 이슈 · Claude 대시보드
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

// 지금 주소가 어느 메뉴 칸의 화면인가. 맞는 칸이 없으면(토큰 화면) undefined
function findMenuItem(pathname: string): MenuItem | undefined {
  const items = MENU.flatMap((group) => group.items);
  return items.find((item) => {
    // MenuLink 와 같은 규칙. 홈(/)은 주소가 똑같을 때만 맞는다
    const isEnd = item.to === HOME_PATH;
    return matchPath({ path: item.to, end: isEnd }, pathname) !== null;
  });
}

// 이슈 하나를 연 주소면 그 번호. 예: /issues/12/overview 는 12, /issues/new 는 null
function findIssueNumberInPath(pathname: string): number | null {
  const match = matchPath(`${ISSUES_PATH}/:issueNumber/*`, pathname);
  if (match === null) {
    return null;
  }
  // 라우터(app/router.tsx)가 이슈 번호를 확인할 때와 같은 규칙으로 본다
  return findIssueNumber(`claude/issue-${match.params.issueNumber}`);
}
