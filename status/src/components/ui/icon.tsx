import type { JSX } from "react";

import styles from "@styles/components/ui/icon.module.css";

export enum IconName {
  HOME = "home",
  ISSUES = "issues",
  RUNS = "runs",
  PULLS = "pulls",
  TIMELINE = "timeline",
  AUTOMATION = "automation",
  TOKEN = "token",
  WORKSPACE = "workspace",
  SETTINGS = "settings",
  EVAL = "eval",
  BRAIN = "brain",
  SKILLS = "skills",
  TESTS = "tests",
  HOW = "how",
  LOGS = "logs",
  FILES = "files",
  ARROW_LEFT = "arrow-left",
  FOLD = "fold",
  UNFOLD = "unfold",
}

// 24px 격자의 선 아이콘. 같은 대상에는 어디서나 같은 아이콘을 쓴다
const PATHS: Record<IconName, string> = {
  [IconName.HOME]: "M3 10.5 12 3l9 7.5M5 9v11h14V9",
  [IconName.ISSUES]: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8v4M12 16h.01",
  [IconName.RUNS]: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM10 8.5l5 3.5-5 3.5Z",
  [IconName.PULLS]: "M6 3v12M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 15V8a2 2 0 0 0-2-2h-4M14 3l-3 3 3 3",
  [IconName.TIMELINE]: "M3 5h8M7 12h10M10 19h11M3 3v18",
  [IconName.AUTOMATION]: "M13 2 4 14h7l-1 8 9-12h-7Z",
  [IconName.TOKEN]: "M15 7a4 4 0 1 1-3.5 6L4 20.5 3.5 17l2-2-1.5-1.5 2-2 1.5 1.5 2.5-2.5A4 4 0 0 1 15 7ZM16 8h.01",
  [IconName.WORKSPACE]: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM8 13h4M8 16h7",
  [IconName.EVAL]: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 14h9",
  [IconName.BRAIN]: "M9.5 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M2.5 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16.5 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M10.8 7.2l-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9",
  [IconName.SKILLS]: "M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2ZM4 21V5M8 7h6M8 11h6",
  [IconName.TESTS]: "M4 5h16v11H4ZM8 20h8M12 16v4M8 11l2.5 2L16 8",
  [IconName.HOW]: "M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14",
  [IconName.LOGS]: "M6 3h9l4 4v14H6ZM14 3v5h5M9 12h7M9 16h7M9 8h2",
  [IconName.FILES]: "M5 3h9l5 5v13H5ZM14 3v5h5M9.5 12.5 7 15l2.5 2.5M14.5 12.5 17 15l-2.5 2.5",
  [IconName.SETTINGS]: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4",
  [IconName.ARROW_LEFT]: "M19 12H5M12 19l-7-7 7-7",
  // 왼쪽 칸이 있는 창. 화살표가 왼쪽이면 그 칸을 접고, 오른쪽이면 편다
  [IconName.FOLD]: "M4 5h16v14H4ZM9 5v14M16 9.5 13.5 12l2.5 2.5",
  [IconName.UNFOLD]: "M4 5h16v14H4ZM9 5v14M13.5 9.5 16 12l-2.5 2.5",
};

/** 16px 선 아이콘. 꾸밈이라 화면 읽기 프로그램에는 숨긴다. 이름은 옆 글자나 aria-label 이 맡는다. */
export function Icon({ name }: { name: IconName }): JSX.Element {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
