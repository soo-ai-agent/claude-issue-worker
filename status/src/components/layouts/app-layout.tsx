import { useEffect, useState, type JSX } from "react";
import { NavLink, Outlet } from "react-router-dom";

import { Icon, IconName } from "@/components/ui/icon";
import {
  AUTOMATION_PATH, BRAIN_PATH, EVAL_PATH, FILES_PATH, HOME_PATH, HOW_PATH, ISSUES_PATH, LOGS_PATH, PULLS_PATH, REPOSITORY, RUNS_PATH, SETTINGS_PATH, SKILLS_PATH,
  TESTS_PATH, TIMELINE_PATH, TOKEN_PATH, WORKSPACE_PATH,
} from "@/config/dashboard";
import { DARK_QUERY, ThemeMode, applyThemeMode, loadThemeMode, saveThemeMode } from "@/lib/theme";
import styles from "@styles/components/layouts/app-layout.module.css";

const MENU: readonly { readonly to: string; readonly label: string; readonly icon: IconName }[] = [
  { to: HOME_PATH, label: "홈", icon: IconName.HOME },
  { to: ISSUES_PATH, label: "이슈", icon: IconName.ISSUES },
  { to: RUNS_PATH, label: "실행", icon: IconName.RUNS },
  { to: LOGS_PATH, label: "로그", icon: IconName.LOGS },
  { to: PULLS_PATH, label: "PR", icon: IconName.PULLS },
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
  return (
    <div className={styles.shell}>
      {/* 키보드로 들어온 사람이 메뉴 열다섯 칸을 건너 바로 본문으로 갈 수 있게 한다. 누르기 전에는 숨어 있다 */}
      <a className={styles.skipLink} href="#main" onClick={(event): void => {
        // 해시 주소를 쓰는 라우터라 #main 으로 주소를 바꾸지 않고 본문에 포커스만 옮긴다
        event.preventDefault();
        document.getElementById("main")?.focus();
      }}>본문으로 건너뛰기</a>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <span className={styles.product}>Claude 대시보드</span>
          <span className={styles.repository}>{REPOSITORY}</span>
        </h1>
        <nav className={styles.menu} aria-label="주 메뉴">
          {MENU.map((item) => (
            <NavLink key={item.to} className={styles.menuLink} to={item.to} end={item.to === HOME_PATH}>
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.bottom}>
          <ThemeSwitch />
          <NavLink className={styles.menuLink} to={TOKEN_PATH}>
            <Icon name={IconName.TOKEN} />
            토큰
          </NavLink>
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

const THEME_OPTIONS: readonly { readonly mode: ThemeMode; readonly label: string }[] = [
  { mode: ThemeMode.SYSTEM, label: "시스템" },
  { mode: ThemeMode.LIGHT, label: "밝게" },
  { mode: ThemeMode.DARK, label: "어둡게" },
];

/** 밝은 화면과 어두운 화면을 고릅니다. 시스템이면 OS 설정이 바뀔 때 따라 바뀝니다. */
function ThemeSwitch(): JSX.Element {
  const [mode, setMode] = useState<ThemeMode>(loadThemeMode);

  useEffect(() => {
    applyThemeMode(mode);
    if (mode !== ThemeMode.SYSTEM) {
      return undefined;
    }
    const query: MediaQueryList = window.matchMedia(DARK_QUERY);
    const follow = (): void => applyThemeMode(ThemeMode.SYSTEM);
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [mode]);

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
              onChange={() => {
                setMode(option.mode);
                saveThemeMode(option.mode);
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
