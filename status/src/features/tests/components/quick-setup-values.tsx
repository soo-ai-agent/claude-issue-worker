import type { JSX } from "react";
import type { SetupOption } from "@/features/tests/utils/setup-options";
import { isSameSetting, TESTER_SETTINGS, type TesterValues, type TesterSetting } from "@/features/tests/utils/tester-settings";
import styles from "./quick-setup.module.css";
import baseStyles from "@/components/ui/base.module.css";

const SHOWN_FILE_COUNT: number = 3;

interface QuickSetupValuesProps {
  option: SetupOption;
  matchedFiles: string[];
  savedValues: Record<string, string>;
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
              <span className={styles.hint}>{getHint(option, name)}</span>
              {name === "CLAUDE_TEST_PATHS" ? <MatchedFiles files={matchedFiles} /> : <></>}
              <SavedValue name={name} next={next} saved={savedValues[name] ?? ""} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function getHint(option: SetupOption, name: keyof TesterValues): string {
  if (name === "CLAUDE_TEST_COMMAND") {
    return option.commandHint;
  }
  if (name === "CLAUDE_TEST_PATHS") {
    return "테스터는 여기에 맞는 파일만 새로 쓰거나 고쳐요";
  }
  return "테스트가 찍은 화면 사진을 이 폴더에서 모아요";
}

function MatchedFiles({ files }: { files: string[] }): JSX.Element {
  return (
    <span className={styles.hint}>
      {files.length === 0 ? "지금은 여기에 맞는 파일이 없어요" : `지금 여기에 맞는 파일 ${files.length}개: `}
      <span className={baseStyles.data}>{files.slice(0, SHOWN_FILE_COUNT).join(", ")}</span>
      {files.length > SHOWN_FILE_COUNT && " …"}
    </span>
  );
}

interface SavedValueProps {
  name: keyof TesterValues;
  next: string;
  saved: string;
}

function SavedValue({ name, next, saved }: SavedValueProps): JSX.Element {
  if (saved === "") {
    return <></>;
  }
  if (isSameSetting(name, next, saved)) {
    return <span className={styles.hint}>지금 값과 같아요</span>;
  }
  return (
    <span className={styles.change}>
      지금 값 <code className={baseStyles.data}>{saved}</code> 에서 바뀌어요
    </span>
  );
}
