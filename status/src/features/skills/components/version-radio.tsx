import styles from "./source-picker.module.css";
import { type VersionChoice, VersionKind } from "@/features/skills/types";

interface VersionRadioProps {
  choice: VersionChoice;
  radioName: string;
  isChecked: boolean;
  // 설정에 저장된 버전인지
  isSaved: boolean;
  hint: string | null;
  onPick: (value: string) => void;
}

// 버전 하나를 고르는 줄
export function VersionRadio({
  choice,
  radioName,
  isChecked,
  isSaved,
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
          <span>
            <VersionLabel choice={choice} isSaved={isSaved} />
          </span>
          {choice.kind === VersionKind.DEFAULT && <span className={styles.tag}>추천</span>}
        </span>
        {hint !== null && <span className={styles.versionHint}>{hint}</span>}
      </span>
    </label>
  );
}

function VersionLabel({ choice, isSaved }: { choice: VersionChoice; isSaved: boolean }) {
  const name = <span className="data">{choice.name}</span>;
  const now = isSaved ? "지금: " : "";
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
