import type { JSX } from "react";

import { getSettingHint } from "@/features/tests/utils/quick-setup";
import { type SetupOption, TESTER_SETTINGS, type TesterSetting, type TesterValues, isSameSetting } from "@/features/tests/utils/tester-setup";
import styles from "./quick-setup.module.css";

const SHOWN_MATCHES: number = 3;

function makeMatchedFilesNote(files: readonly string[]): JSX.Element {
  return (
    <span className={styles.hint}>
      {files.length === 0 ? "지금은 여기에 맞는 파일이 없어요" : `지금 여기에 맞는 파일 ${files.length}개: `}
      <span className="data">{files.slice(0, SHOWN_MATCHES).join(", ")}</span>
      {files.length > SHOWN_MATCHES ? " …" : null}
    </span>
  );
}

function makeSavedValueNote(name: keyof TesterValues, next: string, saved: string): JSX.Element | null {
  if (saved === "") {
    return null;
  }
  if (isSameSetting(name, next, saved)) {
    return <span className={styles.hint}>지금 값과 같아요</span>;
  }
  return <span className={styles.change}>지금 값 <code className="data">{saved}</code> 에서 바뀌어요</span>;
}

interface QuickSetupValuesProps {
  readonly option: SetupOption;
  readonly matchedFiles: readonly string[];
  readonly savedValues: Readonly<Record<string, string>>;
}

export function QuickSetupValues({ option, matchedFiles, savedValues }: QuickSetupValuesProps): JSX.Element {
  return (
    <dl className={styles.values}>
      {TESTER_SETTINGS.map(({ name, label }: TesterSetting): JSX.Element | null => {
        const next: string | undefined = option.values[name];
        if (next === undefined) {
          return null;
        }
        return (
          <div key={name}>
            <dt>{label}</dt>
            <dd>
              <code>{next}</code>
              <span className={styles.hint}>{getSettingHint(option, name)}</span>
              {name === "CLAUDE_TEST_PATHS" ? makeMatchedFilesNote(matchedFiles) : null}
              {makeSavedValueNote(name, next, savedValues[name] ?? "")}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
