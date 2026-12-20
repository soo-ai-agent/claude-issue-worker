import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import type { SkillsRepository } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useCreateSkillsRepository } from "@/features/settings/hooks/use-create-skills-repository";
import { useGetSkillEntries } from "@/features/settings/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/settings/hooks/use-get-skills-repository";
import {
  checkSkillsRef, checkSkillsRepository, namesOf, type SharedSkillEntry,
} from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

// 브라우저 토큰으로 읽혀도 엔진은 작업 저장소의 GITHUB_TOKEN 으로 받아, 비공개 저장소는 따로 토큰이 있어야 한다
const PRIVATE_NOTICE: string = "비공개 저장소예요. 작업 저장소의 Actions Secret 에 이 저장소를 읽을 수 있는 토큰을 "
  + "CLAUDE_SKILLS_TOKEN 으로 넣어야 엔진이 스킬을 받아요. 없으면 다음 실행부터 일꾼, 테스터, 리뷰어가 멈춰요.";

function GroupPicker(props: {
  repo: string;
  gitRef: string;
  selected: readonly string[];
  onChange: (groups: string[]) => void;
}): JSX.Element {
  const entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error> = useGetSkillEntries(props.repo, props.gitRef);
  if (entriesQuery.isPending) {
    return <p role="status">그룹을 읽는 중이에요.</p>;
  }
  if (entriesQuery.isLoadingError) {
    return <QueryErrorNotice error={entriesQuery.error} />;
  }
  const found: string[] = [...new Set(entriesQuery.data.map((entry: SharedSkillEntry) => entry.group))];
  // 파일에 적혔지만 이 버전에 없는 그룹도 보여 줘, 모르고 빠지지 않게 한다. 엔진은 없는 그룹이 적히면 실행을 멈춘다
  const groups: string[] = [...new Set([...found, ...props.selected])];
  if (groups.length === 0) {
    return <p className={styles.warn}>이 버전의 skills/ 폴더에 스킬이 없어요. 저장소와 버전을 확인해 주세요.</p>;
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
  groups: readonly string[];
  onGroupsChange: (groups: string[]) => void;
  onCreated: () => void;
}): JSX.Element {
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(props.repo);
  const create: UseMutationResult<void, Error, string> = useCreateSkillsRepository();
  const [isCreating, setIsCreating] = useState<boolean>(false);
  if (repositoryQuery.isPending) {
    return <p role="status">확인하는 중이에요.</p>;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (repositoryQuery.data === null) {
    return (
      <>
        <p className={styles.warn}>{props.repo} 저장소가 없거나 토큰이 볼 수 없어요.</p>
        <div className={styles.row}>
          <button type="button" disabled={create.isPending} onClick={(): void => setIsCreating(true)}>스킬 저장소 만들기</button>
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
      <p role="status">
        연결돼요. 기본 브랜치는 <span className="data">{repository.default_branch}</span> 이고,{" "}
        {repository.permissions?.push === true
          ? "이 토큰으로 스킬 PR 을 열 수 있어요."
          : <span className={styles.warn}>이 토큰은 읽기만 할 수 있어 스킬 PR 은 열 수 없어요.</span>}
      </p>
      {repository.private ? <p className={styles.warn}>{PRIVATE_NOTICE}</p> : null}
      {headSha === ""
        ? <p className={styles.warn}>아직 커밋이 없는 저장소예요.</p>
        : (
          <GroupPicker
            repo={props.repo}
            gitRef={props.gitRef === "" ? repository.default_branch : props.gitRef}
            selected={props.groups}
            onChange={props.onGroupsChange}
          />
        )}
    </>
  );
}

/** 공유 스킬 저장소, 버전, 그룹을 고르고 설정에 저장하는 카드입니다. */
export function SkillsConnectCard({ values }: { values: Readonly<Record<string, string>> }): JSX.Element {
  const [repo, setRepo] = useState<string>(values.CLAUDE_SKILLS_REPO ?? "");
  const [ref, setRef] = useState<string>(values.CLAUDE_SKILLS_REF ?? "");
  const [groups, setGroups] = useState<string[]>(namesOf(values.CLAUDE_SKILLS_GROUPS));
  // 「연결 확인」을 누른 저장소와 버전. 확인한 것만 저장한다
  const [checked, setChecked] = useState<{ repo: string; ref: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const isChecked: boolean = checked !== null && checked.repo === repo.trim() && checked.ref === ref.trim();
  // CheckResult 와 같은 키라 한 번만 읽는다
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(isChecked ? repo.trim() : "");
  const canSave: boolean = repo.trim() === "" || (isChecked && repositoryQuery.data !== undefined && repositoryQuery.data !== null);

  function check(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const found: string | null = checkSkillsRepository(repo.trim()) ?? checkSkillsRef(ref.trim());
    setProblem(found);
    setChecked(found === null && repo.trim() !== "" ? { repo: repo.trim(), ref: ref.trim() } : null);
  }

  function submit(): void {
    const isOff: boolean = repo.trim() === "";
    save.mutate({
      CLAUDE_SKILLS_REPO: repo.trim(),
      CLAUDE_SKILLS_REF: isOff ? "" : ref.trim(),
      CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
    });
  }

  return (
    <form className={styles.card} onSubmit={check}>
      <h3>연결</h3>
      <p className={styles.intro}>
        스킬 저장소는 skills/&lt;그룹&gt;/&lt;이름&gt;/SKILL.md 꼴로 스킬을 담아요. 엔진이 실행마다 내려받아
        .claude/skills 와 함께 읽어요. 내려받은 스킬은 작업 저장소에 커밋하지 않아요.
      </p>
      <div className={`${styles.form} ${styles.formWithButton}`}>
        <label className={styles.field}>
          스킬 저장소
          <input placeholder="소유자/agent-skills" value={repo} onChange={(event): void => setRepo(event.target.value)} />
        </label>
        <label className={styles.field}>
          버전
          <input placeholder="비우면 기본 브랜치" value={ref} onChange={(event): void => setRef(event.target.value)} />
        </label>
        <button type="submit">연결 확인</button>
      </div>
      <p className={styles.description}>버전은 브랜치, 태그, 커밋 sha 를 적어요. 저장소를 비우고 저장하면 공유 스킬을 꺼요.</p>
      {problem === null ? null : <p role="alert">{problem}</p>}
      {isChecked && checked !== null
        ? (
          <CheckResult
            repo={checked.repo}
            gitRef={checked.ref}
            groups={groups}
            onGroupsChange={setGroups}
            onCreated={(): void => save.mutate({ CLAUDE_SKILLS_REPO: checked.repo, CLAUDE_SKILLS_REF: "", CLAUDE_SKILLS_GROUPS: "" })}
          />
        )
        : null}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <span className={styles.description} role="status">
          {save.isSuccess ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : null}
          {canSave ? null : "연결을 확인하면 저장할 수 있어요."}
        </span>
        <button
          type="button"
          data-variant="primary"
          disabled={save.isPending || !canSave}
          onClick={submit}
        >
          저장
        </button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </form>
  );
}
