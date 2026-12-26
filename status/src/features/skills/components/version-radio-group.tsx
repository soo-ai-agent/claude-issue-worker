import type { JSX } from "react";

import { VersionRadio } from "@/features/skills/components/version-radio";
import type { VersionOption, VersionOptionGroup } from "@/features/skills/hooks/use-version-picker";
import styles from "./source-picker.module.css";

interface VersionRadioGroupProps {
  readonly group: VersionOptionGroup;
  // 이 묶음을 고르면 어떻게 되는지 알리는 이름
  readonly title: string;
  readonly radioName: string;
  readonly saved: string;
  readonly onPick: (value: string) => void;
}

/** 목록에서 읽은 브랜치나 태그 한 묶음입니다. */
export function VersionRadioGroup({ group, title, radioName, saved, onPick }: VersionRadioGroupProps): JSX.Element {
  return (
    <div className={styles.versionGroup} role="group" aria-label={title}>
      <p className={styles.status} aria-hidden="true">{title}</p>
      {group.options.map((option: VersionOption): JSX.Element => (
        <VersionRadio
          key={`${option.choice.kind}:${option.choice.value}`}
          choice={option.choice}
          radioName={radioName}
          isChecked={option.isChecked}
          saved={saved}
          hint={null}
          onPick={onPick}
        />
      ))}
    </div>
  );
}
