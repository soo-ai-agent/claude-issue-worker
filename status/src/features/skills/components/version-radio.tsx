import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";
import styles from "./source-picker.module.css";

function makeChoiceLabel(choice: VersionChoice, saved: string) {
  const name = <span className="data">{choice.name}</span>;
  const now = choice.value === saved ? "지금: " : "";
  switch (choice.kind) {
    case VersionKind.DEFAULT:
      return <>늘 최신 ({name})</>;
    case VersionKind.COMMIT:
      return (
        <>
          {now}특정 시점으로 고정 (커밋 번호 {name})
        </>
      );
    case VersionKind.CUSTOM:
      return (
        <>
          {now}
          {name} (직접 적은 이름)
        </>
      );
    case VersionKind.BRANCH:
    case VersionKind.TAG:
      return name;
  }
}

interface VersionRadioProps {
  choice: VersionChoice;
  radioName: string;
  isChecked: boolean;
  saved: string;
  hint: string | null;
  onPick: (value: string) => void;
}

export function VersionRadio({
  choice,
  radioName,
  isChecked,
  saved,
  hint,
  onPick,
}: VersionRadioProps) {
  return (
    <label className={styles.version}>
      <input
        type="radio"
        name={radioName}
        checked={isChecked}
        onChange={() => onPick(choice.value)}
      />
      <span>
        <span className={styles.versionName}>
          <span>{makeChoiceLabel(choice, saved)}</span>
          {choice.kind === VersionKind.DEFAULT ? <span className={styles.tag}>추천</span> : null}
        </span>
        {hint === null ? null : <span className={styles.versionHint}>{hint}</span>}
      </span>
    </label>
  );
}
