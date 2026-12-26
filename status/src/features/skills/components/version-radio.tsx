import type { JSX } from "react";

import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";
import styles from "./source-picker.module.css";

function choiceLabel(choice: VersionChoice, saved: string): JSX.Element {
  const name: JSX.Element = <span className="data">{choice.name}</span>;
  const now: string = choice.value === saved ? "지금: " : "";
  switch (choice.kind) {
    case VersionKind.DEFAULT:
      return <>늘 최신 ({name})</>;
    case VersionKind.COMMIT:
      return <>{now}특정 시점으로 고정 (커밋 번호 {name})</>;
    case VersionKind.CUSTOM:
      return <>{now}{name} (직접 적은 이름)</>;
    case VersionKind.BRANCH:
    case VersionKind.TAG:
      return name;
  }
}

interface VersionRadioProps {
  readonly choice: VersionChoice;
  // 같은 묶음의 radio 가 함께 쓰는 이름
  readonly radioName: string;
  readonly isChecked: boolean;
  // 설정 파일에 지금 적힌 값. 같은 보기에 「지금」을 붙인다
  readonly saved: string;
  // 이 보기를 고르면 어떻게 되는지. 없으면 null
  readonly hint: string | null;
  readonly onPick: (value: string) => void;
}

/** 버전 보기 하나를 고르는 칸입니다. */
export function VersionRadio({ choice, radioName, isChecked, saved, hint, onPick }: VersionRadioProps): JSX.Element {
  return (
    <label className={styles.version}>
      <input type="radio" name={radioName} checked={isChecked} onChange={(): void => onPick(choice.value)} />
      <span>
        <span className={styles.versionName}>
          <span>{choiceLabel(choice, saved)}</span>
          {choice.kind === VersionKind.DEFAULT ? <span className={styles.tag}>추천</span> : null}
        </span>
        {hint === null ? null : <span className={styles.versionHint}>{hint}</span>}
      </span>
    </label>
  );
}
