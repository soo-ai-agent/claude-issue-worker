import { type ChangeEvent, type JSX, type KeyboardEvent, useId } from "react";

import { Button } from "@/components/ui/button";
import { VersionRadio } from "@/features/skills/components/version-radio";
import { VersionRadioGroup } from "@/features/skills/components/version-radio-group";
import { useVersionPicker, type VersionOption, type VersionOptionGroup, type VersionPickerView } from "@/features/skills/hooks/use-version-picker";
import { VersionKind } from "@/features/skills/types/version-kind";
import styles from "./source-picker.module.css";

const FOLLOW_HINT: string = "스킬 저장소가 바뀌면 다음 실행부터 따라가요.";
const PIN_HINT: string = "이 시점으로 고정해요. 스킬 저장소가 바뀌어도 따라가지 않아요.";
// 목록에서 확인하지 못한 이름은 줄기인지 시점인지 몰라 둘 다 알린다
const CUSTOM_HINT: string = "브랜치 이름이면 바뀔 때마다 따라가고, 이름 붙인 시점(태그)이나 커밋 번호면 고정돼요.";
const GROUP_TITLES: Readonly<Record<VersionKind.BRANCH | VersionKind.TAG, string>> = {
  [VersionKind.BRANCH]: `따라가는 브랜치. ${FOLLOW_HINT}`,
  [VersionKind.TAG]: `이름 붙인 시점(태그). ${PIN_HINT}`,
};

function hintOf(kind: VersionKind): string | null {
  switch (kind) {
    case VersionKind.DEFAULT:
      return FOLLOW_HINT;
    case VersionKind.COMMIT:
      return PIN_HINT;
    case VersionKind.CUSTOM:
      return CUSTOM_HINT;
    default:
      return null;
  }
}

interface VersionPickerProps {
  readonly repo: string;
  readonly defaultBranch: string;
  // 설정 파일에 지금 적힌 값. 목록에 없어도 그대로 둘 수 있게 보여 준다
  readonly saved: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** 스킬 저장소의 어느 버전을 쓸지 고릅니다. 값은 설정의 CLAUDE_SKILLS_REF 에 그대로 적힙니다(빈 글자는 기본 브랜치). */
export function VersionPicker({ repo, defaultBranch, saved, value, onChange }: VersionPickerProps): JSX.Element {
  const radioName: string = useId();
  const picker: VersionPickerView = useVersionPicker(repo, defaultBranch, saved, value, onChange);

  function applyOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      event.preventDefault();
      picker.applyTyped();
    }
  }

  return (
    <fieldset className={styles.versions}>
      <legend>어느 버전을 쓸까요?</legend>
      {picker.mainOptions.map((option: VersionOption): JSX.Element => (
        <VersionRadio
          key={`${option.choice.kind}:${option.choice.value}`}
          choice={option.choice}
          radioName={radioName}
          isChecked={option.isChecked}
          saved={saved}
          // 목록을 읽는 중에는 직접 적은 이름이 줄기인지 시점인지 아직 몰라 설명을 미룬다
          hint={option.choice.kind === VersionKind.CUSTOM && picker.listStatus === "pending" ? null : hintOf(option.choice.kind)}
          onPick={onChange}
        />
      ))}
      <p className={styles.status} role="status">
        {picker.listStatus === "pending" ? "다른 버전을 가져오는 중이에요." : null}
        {picker.listStatus === "error" ? "지금 토큰으로는 다른 버전 목록을 읽지 못했어요. 이름을 알면 아래에 직접 적어 주세요." : null}
      </p>
      <details className={styles.more} open={picker.isOtherChecked}>
        <summary>다른 버전 고르기{picker.otherCount === 0 ? null : <> (<span className="data">{picker.otherCount}개</span>)</>}</summary>
        {picker.otherGroups.map((group: VersionOptionGroup): JSX.Element => (
          <VersionRadioGroup key={group.kind} group={group} title={GROUP_TITLES[group.kind]} radioName={radioName} saved={saved} onPick={onChange} />
        ))}
        {picker.unusableCount === 0
          ? null
          : <p className={styles.status}>이름에 한글이나 특수 글자가 든 <span className="data">{picker.unusableCount}개</span>는 엔진이 받지 못해 뺐어요.</p>}
        <div className={styles.typed}>
          <label className={styles.find}>
            이름이나 커밋 번호(40자)를 알고 있어요
            <input
              value={picker.typed}
              onChange={(event: ChangeEvent<HTMLInputElement>): void => picker.changeTyped(event.target.value)}
              onKeyDown={applyOnEnter}
            />
          </label>
          <Button onClick={picker.applyTyped}>이 버전 쓰기</Button>
        </div>
        {picker.problem === null ? null : <p className={styles.problem} role="alert">{picker.problem}</p>}
      </details>
    </fieldset>
  );
}
