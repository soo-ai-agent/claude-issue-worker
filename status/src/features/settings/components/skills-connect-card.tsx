import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, type ReactNode, useRef, useState } from "react";

import type { SkillsRepository } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCreateSkillsRepository } from "@/features/settings/hooks/use-create-skills-repository";
import { useGetSkillEntries } from "@/features/settings/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/settings/hooks/use-get-skills-repository";
import { namesOf, type SharedSkillEntry } from "@/features/settings/utils/shared-skills";
import { RepoPicker } from "@/features/skills/components/repo-picker";
import { VersionPicker } from "@/features/skills/components/version-picker";
import { isSameConnection } from "@/features/skills/utils/skill-source";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";
import pickerStyles from "@styles/features/skills/components/source-picker.module.css";

// 브라우저 토큰으로 읽혀도 엔진은 작업 저장소의 GITHUB_TOKEN 으로 받아, 비공개 저장소는 따로 토큰이 있어야 한다
const PRIVATE_NOTICE: string = "비공개 저장소예요. 작업 저장소의 Actions Secret 에 이 저장소를 읽을 수 있는 토큰을 "
  + "CLAUDE_SKILLS_TOKEN 으로 넣어야 엔진이 스킬을 받아요. 없으면 다음 실행부터 일꾼, 테스터, 리뷰어가 멈춰요.";

function GroupPicker(props: {
  repo: string;
  gitRef: string;
  selected: readonly string[];
  onChange: (groups: string[]) => void;
}): JSX.Element | null {
  const entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error> = useGetSkillEntries(props.repo, props.gitRef);
  // 읽는 중과 찾은 수는 카드의 알림 자리가 알린다
  if (entriesQuery.isPending) {
    return null;
  }
  if (entriesQuery.isLoadingError) {
    return <QueryErrorNotice error={entriesQuery.error} />;
  }
  const found: string[] = [...new Set(entriesQuery.data.map((entry: SharedSkillEntry) => entry.group))];
  // 파일에 적혔지만 이 버전에 없는 그룹도 보여 줘, 모르고 빠지지 않게 한다. 엔진은 없는 그룹이 적히면 실행을 멈춘다
  const groups: string[] = [...new Set([...found, ...props.selected])];
  if (groups.length === 0) {
    return null;
  }
  return (
    <fieldset className={skillStyles.groups}>
      <legend className={styles.description}>쓸 그룹 (하나도 고르지 않으면 모든 그룹)</legend>
      {groups.map((group: string) => (
        <label key={group}>
          <input
            type="checkbox"
            checked={props.selected.includes(group)}
            onChange={(event): void => props.onChange(event.target.checked
              ? [...props.selected, group]
              : props.selected.filter((name: string) => name !== group))}
          />
          <span className="data">{group}</span>
          {found.includes(group) ? null : <span className={styles.warn}> (이 버전에 없어요. 고른 채 저장하면 엔진이 실행을 멈춰요)</span>}
        </label>
      ))}
    </fieldset>
  );
}

function CheckResult(props: {
  repo: string;
  gitRef: string;
  // 설정 파일에 적힌 버전. 다른 저장소를 골랐으면 빈 글자
  savedRef: string;
  onRefChange: (ref: string) => void;
  groups: readonly string[];
  onGroupsChange: (groups: string[]) => void;
  onCreated: () => void;
}): JSX.Element | null {
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(props.repo);
  const create: UseMutationResult<void, Error, string> = useCreateSkillsRepository();
  const [isCreating, setIsCreating] = useState<boolean>(false);
  if (repositoryQuery.isPending) {
    return null;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (repositoryQuery.data === null) {
    return (
      <>
        <div className={styles.row}>
          <button type="button" disabled={create.isPending} onClick={(): void => setIsCreating(true)}>이 이름으로 새 스킬 저장소 만들기</button>
        </div>
        {create.isError ? <QueryErrorNotice error={create.error} /> : null}
        {isCreating
          ? (
            <ConfirmDialog
              title={`${props.repo} 를 만들까요?`}
              confirmLabel="만들기"
              isPending={create.isPending}
              onClose={(): void => setIsCreating(false)}
              onConfirm={(): void => create.mutate(props.repo, {
                onSuccess: props.onCreated,
                onSettled: (): void => setIsCreating(false),
              })}
            >
              <p>
                비공개 저장소를 만들고, 기본 브랜치에 구조를 설명하는 README.md 와 예시 스킬
                skills/common/example 을 올려요. 만든 뒤 이 저장소를 설정에 저장해요.
                토큰에 Administration 쓰기 권한이 있어야 해요.
              </p>
              <p className={styles.warn}>{PRIVATE_NOTICE}</p>
            </ConfirmDialog>
          )
          : null}
      </>
    );
  }
  const { repository, headSha } = repositoryQuery.data;
  return (
    <>
      <p>
        {repository.permissions?.push === true
          ? "이 토큰으로 스킬을 고치자는 제안(PR)을 올릴 수 있어요."
          : "이 토큰은 읽기만 할 수 있어, 스킬을 고치자는 제안(PR)은 올릴 수 없어요."}
      </p>
      {repository.private ? <p className={styles.warning}>{PRIVATE_NOTICE}</p> : null}
      {headSha === ""
        ? null
        : (
          <>
            <VersionPicker
              repo={props.repo}
              defaultBranch={repository.default_branch}
              saved={props.savedRef}
              value={props.gitRef}
              onChange={props.onRefChange}
            />
            <GroupPicker
              repo={props.repo}
              gitRef={props.gitRef === "" ? repository.default_branch : props.gitRef}
              selected={props.groups}
              onChange={props.onGroupsChange}
            />
          </>
        )}
    </>
  );
}

/**
 * 공유 스킬 저장소를 GitHub 목록에서 찾아 고르고, 버전과 그룹을 골라 설정에 저장하는 카드입니다.
 *
 * @param save - 설정을 저장하는 변경. 저장하면 이 카드가 새로 그려지므로, 저장 결과가 남게 부모가 들고 내려 줍니다.
 */
export function SkillsConnectCard({ values, save }: {
  values: Readonly<Record<string, string>>;
  save: UseMutationResult<void, Error, Readonly<Record<string, string>>>;
}): JSX.Element {
  const savedRepo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const savedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const savedGroups: string[] = namesOf(values.CLAUDE_SKILLS_GROUPS);
  // 고른 저장소는 고르는 즉시 읽어 확인한다. 읽힌 저장소만 저장한다
  const [repo, setRepo] = useState<string>(savedRepo);
  const [ref, setRef] = useState<string>(savedRef);
  const [groups, setGroups] = useState<string[]>(savedGroups);
  const [isFinding, setIsFinding] = useState<boolean>(false);
  const findButton = useRef<HTMLButtonElement>(null);
  // CheckResult, GroupPicker 와 같은 키라 한 번만 읽는다
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const found: SkillsRepository | null = repositoryQuery.data ?? null;
  const readRef: string = found === null || found.headSha === "" || ref !== "" ? ref : found.repository.default_branch;
  const entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error> = useGetSkillEntries(
    found === null || found.headSha === "" ? "" : repo, readRef,
  );
  const isOff: boolean = repo === "";
  const isChanged: boolean = !isSameConnection(
    { repo: savedRepo, ref: savedRef, groups: savedGroups }, { repo: repo, ref: ref, groups: groups },
  );
  const isReadable: boolean = isOff || found !== null;
  const hasNoSkills: boolean = entriesQuery.data?.length === 0;

  function closeFinder(): void {
    setIsFinding(false);
    // 찾기 상자가 사라져도 키보드 자리를 잃지 않게 연 버튼으로 돌려준다
    findButton.current?.focus();
  }

  function pick(picked: string): void {
    if (picked !== repo) {
      // 다른 저장소의 버전과 그룹은 맞지 않으니 처음부터 고른다
      setRef(picked === savedRepo ? savedRef : "");
      setGroups(picked === savedRepo ? savedGroups : []);
    }
    setRepo(picked);
    closeFinder();
  }

  function submit(): void {
    save.mutate({
      CLAUDE_SKILLS_REPO: repo,
      CLAUDE_SKILLS_REF: isOff ? "" : ref,
      CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
    });
  }

  // 고른 저장소를 확인한 결과. 늘 그려 둔 알림 자리 하나에서 글만 바꿔, 화면 낭독기가 빠짐없이 읽게 한다
  let check: ReactNode = null;
  let isCheckWarning: boolean = false;
  if (isOff || repositoryQuery.isLoadingError) {
    check = null;
  } else if (repositoryQuery.isPending) {
    check = "저장소를 확인하는 중이에요.";
  } else if (found === null) {
    isCheckWarning = true;
    check = (
      <>
        <span className="data">{repo}</span> 저장소를 읽지 못했어요. 없는 저장소이거나 지금 토큰이 볼 수 없어요.
        「다른 저장소 찾기」로 다시 고르거나, 아직 없는 저장소라면 아래에서 새로 만들 수 있어요.
      </>
    );
  } else if (found.headSha === "") {
    isCheckWarning = true;
    check = "저장소를 읽을 수 있지만, 아직 아무것도 올리지 않은 빈 저장소예요.";
  } else if (entriesQuery.isPending) {
    check = "저장소를 읽을 수 있어요. 스킬을 찾는 중이에요.";
  } else if (entriesQuery.data === undefined) {
    check = null;
  } else if (entriesQuery.data.length === 0) {
    isCheckWarning = true;
    check = "이 버전에서 스킬 폴더(skills/)를 찾지 못했어요. 스킬이 없는 저장소이거나 버전 이름이 틀렸을 수 있어요. 다른 저장소나 버전을 골라 주세요.";
  } else {
    check = (
      <>
        저장소를 읽을 수 있어요. 스킬 <span className="data">{entriesQuery.data.length}개</span>를 찾았어요(그룹{" "}
        <span className="data">{new Set(entriesQuery.data.map((entry: SharedSkillEntry) => entry.group)).size}개</span>).
      </>
    );
  }

  let hint: string | null;
  if (save.isPending) {
    hint = "저장하는 중이에요.";
  } else if (!isChanged) {
    if (save.isSuccess) {
      hint = "설정 파일(.github/claude.yml)에 저장했어요. 다음 실행부터 적용돼요.";
    } else {
      hint = savedRepo === "" ? null : "저장된 그대로예요. 저장소나 버전, 그룹을 바꾸면 저장할 수 있어요.";
    }
  } else if (isOff) {
    hint = "아직 저장하지 않았어요. 저장하면 공유 스킬을 꺼요.";
  } else if (!isReadable) {
    hint = "아직 저장하지 않았어요. 저장소를 읽을 수 있어야 저장할 수 있어요.";
  } else if (hasNoSkills) {
    hint = "아직 저장하지 않았어요. 스킬이 없는 저장소지만 그래도 저장할 수 있어요.";
  } else {
    hint = "아직 저장하지 않았어요. 저장을 눌러야 적용돼요.";
  }

  return (
    <section className={styles.card}>
      <h3>연결</h3>
      <p className={styles.intro}>
        스킬을 모아 둔 GitHub 저장소를 고르면, Claude 가 일할 때마다 그 저장소의 스킬을 내려받아 함께 읽어요.
        주소를 몰라도 아래에서 찾아 고를 수 있어요.
      </p>
      <div className={pickerStyles.chosen}>
        <p className={pickerStyles.chosenName}>
          {isOff
            ? "아직 고른 스킬 저장소가 없어요."
            : <>스킬 저장소 <strong className="data">{repo}</strong></>}
        </p>
        <button
          ref={findButton}
          type="button"
          data-variant={isOff && !isFinding ? "primary" : undefined}
          aria-expanded={isFinding}
          onClick={(): void => setIsFinding(!isFinding)}
        >
          {isFinding ? "찾기 닫기" : isOff ? "저장소 찾기" : "다른 저장소 찾기"}
        </button>
        {isOff ? null : <button type="button" onClick={(): void => pick("")}>연결 끊기</button>}
      </div>
      {isFinding ? <RepoPicker connected={savedRepo} onPick={pick} onClose={closeFinder} /> : null}
      <p className={isCheckWarning ? styles.warning : pickerStyles.check} role="status">{check}</p>
      {isOff
        ? null
        : (
          <CheckResult
            repo={repo}
            gitRef={ref}
            savedRef={repo === savedRepo ? savedRef : ""}
            onRefChange={setRef}
            groups={groups}
            onGroupsChange={setGroups}
            onCreated={(): void => save.mutate({ CLAUDE_SKILLS_REPO: repo, CLAUDE_SKILLS_REF: "", CLAUDE_SKILLS_GROUPS: "" })}
          />
        )}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <span className={isChanged && !save.isPending ? pickerStyles.unsaved : styles.description} role="status">{hint}</span>
        <button
          type="button"
          data-variant="primary"
          disabled={save.isPending || !isChanged || !isReadable}
          onClick={submit}
        >
          저장
        </button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </section>
  );
}
