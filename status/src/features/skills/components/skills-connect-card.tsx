import { type UseQueryResult, type UseMutationResult } from "@tanstack/react-query";
import { type ReactNode, useRef, useState, type JSX, type RefObject } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { SETTINGS_SKILLS_PATH } from "@/config/paths";
import { RepoPicker } from "@/features/skills/components/repo-picker";
import { SkillsRepositoryCheck } from "@/features/skills/components/skills-repository-check";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { makeConnectionSettings } from "@/features/skills/utils/skill-settings";
import { isSameConnection } from "@/features/skills/utils/skill-source";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";
import pickerStyles from "./source-picker.module.css";
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import type { SkillConnection } from "@/features/skills/types/skill-connection";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";

export function SkillsConnectCard({ saved }: { saved: SkillConnection }): JSX.Element {
  const save: UseMutationResult<void, Error, Record<string, string>> = useChangeSettings();
  const [edited, setEdited] = useState<Partial<SkillConnection>>({});
  const { repo, ref: gitRef, groups } = { ...saved, ...edited };
  const [isFinding, setIsFinding] = useState<boolean>(false);
  const findButtonRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const isOff: boolean = repo === "";

  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const found: SkillsRepository | null | undefined = repositoryQuery.data;
  const readableRepo: string = found && found.headSha !== "" ? repo : "";
  const defaultBranch: string = found?.repository.default_branch ?? "";
  const readRef: string = gitRef === "" ? defaultBranch : gitRef;
  const entriesQuery: UseQueryResult<SharedSkillEntry[], Error> = useGetSkillEntries(readableRepo, readRef);

  const isChanged: boolean = !isSameConnection(saved, { repo, ref: gitRef, groups });
  const isReadable: boolean = isOff || Boolean(found);
  const check: CheckMessage = makeCheckMessage(repo, repositoryQuery, entriesQuery);

  function closeFinder(): void {
    setIsFinding(false);
    findButtonRef.current?.focus();
  }

  function pickRepo(picked: string): void {
    if (picked !== repo) {
      setEdited(picked === saved.repo ? {} : { repo: picked, ref: "", groups: [] });
    }
    closeFinder();
  }

  function saveConnection(ref: string, groupNames: readonly string[]): void {
    save.mutate(makeConnectionSettings(repo, ref, groupNames), {
      // 저장하는 사이에 더 고친 것은 남긴다
      onSuccess: (): void => setEdited((latest: Partial<SkillConnection>): Partial<SkillConnection> => (latest === edited ? {} : latest)),
    });
  }

  function getSaveHint(): string | null {
    if (save.isPending) {
      return "저장하는 중이에요.";
    }
    if (isChanged) {
      return getUnsavedHint(isOff, isReadable, entriesQuery.data?.length === 0);
    }
    if (save.isSuccess) {
      return "설정 파일(.github/claude.yml)에 저장했어요. 다음 실행부터 적용돼요.";
    }
    return saved.repo === "" ? null : "바뀐 것이 없어요.";
  }

  return (
    <section className={styles.card}>
      <h3>연결</h3>
      <p className={styles.intro}>
        연결하면 Claude 가 일할 때마다 이 저장소의 스킬을 받아 와요. 늘 읽게 하려면 <Link to={SETTINGS_SKILLS_PATH}>설정 › 스킬</Link>에서 기능마다 골라요.
      </p>
      <div className={pickerStyles.chosen}>
        <p className={pickerStyles.chosenName}>
          {isOff ? (
            "아직 고른 스킬 저장소가 없어요."
          ) : (
            <>
              스킬 저장소 <strong className={baseStyles.data}>{repo}</strong>
            </>
          )}
        </p>
        <Button ref={findButtonRef} data-variant={isOff && !isFinding ? "primary" : undefined} aria-expanded={isFinding} onClick={(): void => setIsFinding(!isFinding)}>
          {getFinderLabel(isFinding, isOff)}
        </Button>
        {!isOff ? <Button onClick={(): void => pickRepo("")}>연결 끊기</Button> : <></>}
      </div>
      {isFinding ? <RepoPicker connected={saved.repo} onPick={pickRepo} onClose={closeFinder} /> : <></>}
      {/* 알림 자리를 늘 그려 두고 글만 바꿔야 화면 낭독기가 빠짐없이 읽는다 */}
      <p className={check.isWarning ? styles.warning : pickerStyles.check} role="status">
        {check.text}
      </p>
      {!isOff ? (
        <SkillsRepositoryCheck
          repo={repo}
          gitRef={gitRef}
          savedRef={repo === saved.repo ? saved.ref : ""}
          onRefChange={(ref: string): void => setEdited({ ...edited, ref })}
          groups={groups}
          onGroupsChange={(names: string[]): void => setEdited({ ...edited, groups: names })}
          onCreated={(): void => saveConnection("", [])}
        />
      ) : (
        <></>
      )}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <span className={isChanged && !save.isPending ? pickerStyles.unsaved : styles.description} role="status">
          {getSaveHint()}
        </span>
        <Button data-variant="primary" disabled={!isChanged || !isReadable || save.isPending} onClick={(): void => saveConnection(gitRef, groups)}>
          저장
        </Button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : <></>}
    </section>
  );
}

function getFinderLabel(isFinding: boolean, isOff: boolean): string {
  if (isFinding) {
    return "찾기 닫기";
  }
  return isOff ? "저장소 찾기" : "다른 저장소 찾기";
}

function getUnsavedHint(isOff: boolean, isReadable: boolean, hasNoSkills: boolean): string {
  if (isOff) {
    return "저장하면 공유 스킬을 꺼요.";
  }
  if (!isReadable) {
    return "저장소를 읽을 수 있어야 저장할 수 있어요.";
  }
  if (hasNoSkills) {
    return "스킬이 없는 저장소지만 저장할 수 있어요.";
  }
  return "바뀐 것이 있어요 · 저장해야 적용돼요";
}

interface CheckMessage {
  text: ReactNode;
  isWarning: boolean;
}

function makeCheckMessage(repo: string, repositoryQuery: UseQueryResult<SkillsRepository | null, Error>, entriesQuery: UseQueryResult<SharedSkillEntry[], Error>): CheckMessage {
  if (repo === "" || repositoryQuery.isLoadingError) {
    return { text: null, isWarning: false };
  }
  if (repositoryQuery.isPending) {
    return { text: "저장소를 확인하는 중이에요.", isWarning: false };
  }
  if (repositoryQuery.data === null) {
    const text: JSX.Element = (
      <>
        <span className={baseStyles.data}>{repo}</span> 저장소를 읽지 못했어요. 없는 저장소이거나 지금 토큰이 볼 수 없어요. 다시 고르거나 아래에서 새로 만들 수 있어요.
      </>
    );
    return { text, isWarning: true };
  }
  if (repositoryQuery.data.headSha === "") {
    const text: string = "저장소를 읽을 수 있지만, 아직 아무것도 올리지 않은 빈 저장소예요.";
    return { text, isWarning: true };
  }
  if (entriesQuery.isPending) {
    return { text: "스킬을 찾는 중이에요.", isWarning: false };
  }
  if (entriesQuery.isLoadingError) {
    return { text: null, isWarning: false };
  }
  const entries: SharedSkillEntry[] = entriesQuery.data;
  if (entries.length === 0) {
    const text: string = "이 버전에서 스킬 폴더(skills/)를 찾지 못했어요. 스킬이 없는 저장소이거나 버전 이름이 틀렸을 수 있어요. 다른 저장소나 버전을 골라 주세요.";
    return { text, isWarning: true };
  }
  const groups: Set<string> = new Set(entries.map((entry: SharedSkillEntry): string => entry.group));
  const text: JSX.Element = (
    <>
      스킬 <span className={baseStyles.data}>{entries.length}개</span> · 그룹 <span className={baseStyles.data}>{groups.size}개</span>를 찾았어요.
    </>
  );
  return { text, isWarning: false };
}
