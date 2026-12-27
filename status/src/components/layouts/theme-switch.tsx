import { ThemeMode } from "@/lib/theme";
import { useTheme } from "@/stores/theme";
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

export function ThemeSwitch() {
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
