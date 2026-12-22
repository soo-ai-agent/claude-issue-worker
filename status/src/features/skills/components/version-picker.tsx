import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useId, useState } from "react";

import type { SkillsVersions } from "@/api/skill-sources";
import { checkSkillsRef } from "@/features/settings/utils/shared-skills";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { type VersionChoice, versionChoicesOf, VersionKind } from "@/features/skills/utils/skill-source";
import styles from "@styles/features/skills/components/source-picker.module.css";

const FOLLOW_HINT: string = "스킬 저장소가 바뀌면 다음 실행부터 따라가요.";
const PIN_HINT: string = "이 시점으로 고정해요. 스킬 저장소가 바뀌어도 따라가지 않아요.";
// 목록에서 확인하지 못한 이름은 줄기인지 시점인지 몰라 둘 다 알린다
const CUSTOM_HINT: string = "줄기(브랜치) 이름이면 바뀔 때마다 따라가고, 이름 붙인 시점(태그)이나 커밋 번호면 고정돼요.";
const GROUP_TITLES: Readonly<Record<VersionKind.BRANCH | VersionKind.TAG, string>> = {
  [VersionKind.BRANCH]: `따라가는 줄기(브랜치). ${FOLLOW_HINT}`,
  [VersionKind.TAG]: `이름 붙인 시점(태그). ${PIN_HINT}`,
};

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

/**
 * 스킬 저장소의 어느 버전을 쓸지 고릅니다. 값은 설정의 CLAUDE_SKILLS_REF 에 그대로 적힙니다(빈 글자는 기본 브랜치).
 *
 * @param saved - 설정 파일에 지금 적힌 값. 목록에 없어도 그대로 둘 수 있게 보여 줍니다.
 */
export function VersionPicker(props: {
  repo: string;
  defaultBranch: string;
  saved: string;
  value: string;
  onChange: (value: string) => void;
}): JSX.Element {
  const radioName: string = useId();
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(props.repo);
  const choices: VersionChoice[] = versionChoicesOf({
    defaultBranch: props.defaultBranch,
    branches: versionsQuery.data?.branches ?? [],
    tags: versionsQuery.data?.tags ?? [],
    keep: [props.saved, props.value],
  });
  const isFollowingDefault: boolean = props.value === "" || props.value === props.defaultBranch;
  const isChecked = (choice: VersionChoice): boolean => {
    return choice.kind === VersionKind.DEFAULT ? isFollowingDefault : choice.value === props.value;
  };
  const isListed = (choice: VersionChoice): boolean => choice.kind === VersionKind.BRANCH || choice.kind === VersionKind.TAG;
  const others: VersionChoice[] = choices.filter(isListed);

  function radio(choice: VersionChoice, hint: string | null): JSX.Element {
    return (
      <label key={`${choice.kind}:${choice.value}`} className={styles.version}>
        <input type="radio" name={radioName} checked={isChecked(choice)} onChange={(): void => props.onChange(choice.value)} />
        <span>
          <span className={styles.versionName}>
            <span>{choiceLabel(choice, props.saved)}</span>
            {choice.kind === VersionKind.DEFAULT ? <span className={styles.tag}>추천</span> : null}
          </span>
          {hint === null ? null : <span className={styles.versionHint}>{hint}</span>}
        </span>
      </label>
    );
  }

  function applyTyped(): void {
    const isBad: boolean = typed.trim() === "" || checkSkillsRef(typed.trim()) !== null;
    setProblem(isBad ? "영문, 숫자, . _ / - 로 된 이름이나 커밋 번호(40자)를 적어 주세요." : null);
    if (!isBad) {
      props.onChange(typed.trim());
      setTyped("");
    }
  }

  const names: readonly string[] = [...(versionsQuery.data?.branches ?? []), ...(versionsQuery.data?.tags ?? [])];
  const unusable: number = names.filter((name: string) => checkSkillsRef(name) !== null).length;

  return (
    <fieldset className={styles.versions}>
      <legend>어느 버전을 쓸까요?</legend>
      {choices.filter((choice: VersionChoice) => !isListed(choice)).map((choice: VersionChoice) => {
        // 목록을 읽는 중에는 직접 적은 이름이 줄기인지 시점인지 아직 몰라 설명을 미룬다
        return radio(choice, choice.kind === VersionKind.CUSTOM && versionsQuery.isPending ? null : hintOf(choice.kind));
      })}
      <p className={styles.status} role="status">
        {versionsQuery.isPending ? "다른 버전을 가져오는 중이에요." : null}
        {versionsQuery.isError ? "지금 토큰으로는 다른 버전 목록을 읽지 못했어요. 이름을 알면 아래에 직접 적어 주세요." : null}
      </p>
      <details className={styles.more} open={others.some(isChecked)}>
        <summary>다른 버전 고르기{others.length === 0 ? null : <> (<span className="data">{others.length}개</span>)</>}</summary>
        {([VersionKind.BRANCH, VersionKind.TAG] as const).map((kind: VersionKind.BRANCH | VersionKind.TAG) => {
          const group: VersionChoice[] = others.filter((choice: VersionChoice) => choice.kind === kind);
          return group.length === 0 ? null : (
            <div key={kind} className={styles.versionGroup} role="group" aria-label={GROUP_TITLES[kind]}>
              <p className={styles.status} aria-hidden="true">{GROUP_TITLES[kind]}</p>
              {group.map((choice: VersionChoice) => radio(choice, null))}
            </div>
          );
        })}
        {unusable === 0
          ? null
          : <p className={styles.status}>이름에 한글이나 특수 글자가 든 <span className="data">{unusable}개</span>는 엔진이 받지 못해 뺐어요.</p>}
        <div className={styles.typed}>
          <label className={styles.find}>
            이름이나 커밋 번호(40자)를 알고 있어요
            <input
              value={typed}
              onChange={(event): void => setTyped(event.target.value)}
              onKeyDown={(event): void => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyTyped();
                }
              }}
            />
          </label>
          <button type="button" onClick={applyTyped}>이 버전 쓰기</button>
        </div>
        {problem === null ? null : <p className={styles.problem} role="alert">{problem}</p>}
      </details>
    </fieldset>
  );
}
