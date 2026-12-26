import { type JSX } from "react";

import { ThemeMode } from "@/lib/theme";
import { useTheme } from "@/stores/theme";
import type { ThemeModeSetting } from "@/stores/use-theme-mode";
import styles from "@/components/layouts/app-layout.module.css";

interface ThemeOption {
  readonly mode: ThemeMode;
  readonly label: string;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { mode: ThemeMode.SYSTEM, label: "시스템" },
  { mode: ThemeMode.LIGHT, label: "밝게" },
  { mode: ThemeMode.DARK, label: "어둡게" },
];

/** 밝은 화면과 어두운 화면을 고릅니다. 시스템이면 OS 설정이 바뀔 때 따라 바뀝니다. */
export function ThemeSwitch(): JSX.Element {
  const { mode, setMode }: ThemeModeSetting = useTheme();

  return (
    <fieldset className={styles.theme}>
      <legend className={styles.themeLabel}>화면 테마</legend>
      <div className={styles.themeOptions}>
        {THEME_OPTIONS.map((option: ThemeOption): JSX.Element => (
          <label key={option.mode} className={styles.themeOption}>
            <input
              type="radio"
              name="theme"
              value={option.mode}
              checked={mode === option.mode}
              onChange={(): void => setMode(option.mode)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
