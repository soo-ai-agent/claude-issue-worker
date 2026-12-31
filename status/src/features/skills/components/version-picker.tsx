import { type UseQueryResult } from "@tanstack/react-query";
import { type KeyboardEvent, type ReactNode, useId, useState, type ChangeEvent, type JSX } from "react";

import { Button } from "@/components/ui/button";
import { type SkillsVersions } from "@/features/skills/api/skill-sources";
import { isRefName } from "@/features/skills/utils/shared-skills";
import { makeVersionChoices } from "@/features/skills/utils/skill-source";
import styles from "./source-picker.module.css";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";
import type { VersionTag } from "@/features/skills/types/version-tag";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";

const FOLLOW_HINT: string = "스킬 저장소가 바뀌면 다음 실행부터 따라가요.";
const PIN_HINT: string = "이 시점으로 고정해요. 스킬 저장소가 바뀌어도 따라가지 않아요.";
const CUSTOM_HINT: string = "브랜치 이름이면 바뀔 때마다 따라가고, 이름 붙인 시점(태그)이나 커밋 번호면 고정돼요.";

interface VersionPickerProps {
  repo: string;
  defaultBranch: string;
  saved: string;
  value: string;
  onChange: (value: string) => void;
}

export function VersionPicker({ repo, defaultBranch, saved, value, onChange }: VersionPickerProps): JSX.Element {
  const radioName: string = useId();
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(repo);
  const branches: string[] = versionsQuery.data?.branches ?? [];
  const tags: string[] = (versionsQuery.data?.tags ?? []).map((tag: VersionTag): string => tag.name);
  const unusableNames: string[] = [...branches, ...tags].filter((name: string): boolean => !isRefName(name));

  const choices: VersionChoice[] = makeVersionChoices({ defaultBranch, branches, tags, keep: [saved, value] });
  const branchChoices: VersionChoice[] = choices.filter((choice: VersionChoice): boolean => choice.kind === VersionKind.BRANCH);
  const tagChoices: VersionChoice[] = choices.filter((choice: VersionChoice): boolean => choice.kind === VersionKind.TAG);
  const foldedChoices: VersionChoice[] = [...branchChoices, ...tagChoices];
  const mainChoices: VersionChoice[] = choices.filter((choice: VersionChoice): boolean => !foldedChoices.includes(choice));

  function isPicked(choice: VersionChoice): boolean {
    if (choice.kind === VersionKind.DEFAULT) {
      return value === "" || value === defaultBranch;
    }
    return choice.value === value;
  }

  function getHint(kind: VersionKind): string | null {
    if (kind === VersionKind.DEFAULT) {
      return FOLLOW_HINT;
    }
    if (kind === VersionKind.COMMIT) {
      return PIN_HINT;
    }
    return versionsQuery.isPending ? null : CUSTOM_HINT;
  }

  function applyTyped(): void {
    const name: string = typed.trim();
    if (!isRefName(name)) {
      setProblem("영문, 숫자, . _ / - 로 된 이름이나 커밋 번호(40자)를 적어 주세요.");
      return;
    }
    setProblem(null);
    onChange(name);
    setTyped("");
  }

  function applyOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      event.preventDefault();
      applyTyped();
    }
  }

  function renderRadio(choice: VersionChoice, hint: string | null): JSX.Element {
    return <VersionRadio key={`${choice.kind}:${choice.value}`} choice={choice} radioName={radioName} isChecked={isPicked(choice)} isSaved={choice.value === saved} hint={hint} onPick={onChange} />;
  }

  return (
    <fieldset className={styles.versions}>
      <legend>어느 버전을 쓸까요?</legend>
      {mainChoices.map((choice: VersionChoice): JSX.Element => renderRadio(choice, getHint(choice.kind)))}
      <p className={styles.status} role="status">
        {versionsQuery.isPending && "다른 버전을 가져오는 중이에요."}
        {versionsQuery.isLoadingError && "지금 토큰으로는 다른 버전 목록을 읽지 못했어요. 이름을 알면 아래에 직접 적어 주세요."}
      </p>
      <details className={styles.more} open={foldedChoices.some(isPicked)}>
        <summary>
          다른 버전 고르기
          {foldedChoices.length > 0 ? (
            <>
              {" "}
              (<span className={baseStyles.data}>{foldedChoices.length}개</span>)
            </>
          ) : (
            <></>
          )}
        </summary>
        {branchChoices.length > 0 ? (
          <VersionGroup title={`따라가는 브랜치. ${FOLLOW_HINT}`}>{branchChoices.map((choice: VersionChoice): JSX.Element => renderRadio(choice, null))}</VersionGroup>
        ) : (
          <></>
        )}
        {tagChoices.length > 0 ? <VersionGroup title={`이름 붙인 시점(태그). ${PIN_HINT}`}>{tagChoices.map((choice: VersionChoice): JSX.Element => renderRadio(choice, null))}</VersionGroup> : <></>}
        {unusableNames.length > 0 ? (
          <p className={styles.status}>
            이름에 한글이나 특수 글자가 든 <span className={baseStyles.data}>{unusableNames.length}개</span>는 엔진이 받지 못해 뺐어요.
          </p>
        ) : (
          <></>
        )}
        <div className={styles.typed}>
          <label className={styles.find}>
            이름이나 커밋 번호(40자)를 알고 있어요
            <input value={typed} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setTyped(event.target.value)} onKeyDown={applyOnEnter} />
          </label>
          <Button onClick={applyTyped}>이 버전 쓰기</Button>
        </div>
        {problem !== null ? (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        ) : (
          <></>
        )}
      </details>
    </fieldset>
  );
}

interface VersionRadioProps {
  choice: VersionChoice;
  radioName: string;
  isChecked: boolean;
  isSaved: boolean;
  hint: string | null;
  onPick: (value: string) => void;
}

function VersionRadio({ choice, radioName, isChecked, isSaved, hint, onPick }: VersionRadioProps): JSX.Element {
  return (
    <label className={styles.version}>
      <input type="radio" name={radioName} checked={isChecked} onChange={(): void => onPick(choice.value)} />
      <span>
        <span className={styles.versionName}>
          <span>
            <VersionLabel choice={choice} isSaved={isSaved} />
          </span>
          {choice.kind === VersionKind.DEFAULT ? <span className={styles.tag}>추천</span> : <></>}
        </span>
        {hint !== null ? <span className={styles.versionHint}>{hint}</span> : <></>}
      </span>
    </label>
  );
}

function VersionLabel({ choice, isSaved }: { choice: VersionChoice; isSaved: boolean }): JSX.Element {
  const name: JSX.Element = <span className={baseStyles.data}>{choice.name}</span>;
  const now: "" | "지금: " = isSaved ? "지금: " : "";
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

function VersionGroup({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className={styles.versionGroup} role="group" aria-label={title}>
      <p className={styles.status} aria-hidden="true">
        {title}
      </p>
      {children}
    </div>
  );
}
