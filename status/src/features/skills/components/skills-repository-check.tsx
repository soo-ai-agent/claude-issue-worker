import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type ChangeEvent, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { createSkillsRepository } from "@/features/skills/api/create-skills-repository";
import { VersionPicker } from "@/features/skills/components/version-picker";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";

const PRIVATE_NOTICE: string =
  "비공개 저장소예요. 작업 저장소의 Actions Secret 에 이 저장소를 읽을 수 있는 토큰을 " + "CLAUDE_SKILLS_TOKEN 으로 넣어야 엔진이 스킬을 받아요. 없으면 다음 실행부터 일꾼, 테스터, 리뷰어가 멈춰요.";

interface SkillsRepositoryCheckProps {
  repo: string;
  gitRef: string;
  savedRef: string;
  onRefChange: (ref: string) => void;
  groups: string[];
  onGroupsChange: (groups: string[]) => void;
  onCreated: () => void;
}

export function SkillsRepositoryCheck({ repo, gitRef, savedRef, onRefChange, groups, onGroupsChange, onCreated }: SkillsRepositoryCheckProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  // 만들고 나면 사라지는 「새로 만들기」 버튼 안에 두면 onCreated 가 불리지 않는다
  const creating: UseMutationResult<void, Error, string> = useMutation({
    mutationFn: createSkillsRepository,
    onSettled: (_data: void | undefined, _error: Error | null, createdRepo: string): Promise<void> => queryClient.invalidateQueries({ queryKey: ["shared-skills", createdRepo] }),
  });

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  function createRepository(): void {
    creating.mutate(repo, { onSuccess: onCreated, onSettled: closeConfirm });
  }

  if (repositoryQuery.isPending) {
    return <></>;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (repositoryQuery.data === null) {
    return (
      <>
        <div className={styles.row}>
          <Button disabled={creating.isPending} onClick={(): void => setIsConfirming(true)}>
            이 이름으로 새 스킬 저장소 만들기
          </Button>
        </div>
        {creating.isError ? <QueryErrorNotice error={creating.error} /> : <></>}
        {isConfirming ? (
          <ConfirmDialog title={`${repo} 를 만들까요?`} confirmLabel="만들기" isPending={creating.isPending} onClose={closeConfirm} onConfirm={createRepository}>
            <p>
              비공개 저장소를 만들고, 기본 브랜치에 구조를 설명하는 README.md 와 예시 스킬 skills/common/example 을 올려요. 만든 뒤 이 저장소를 설정에 저장해요. 토큰에 Administration 쓰기 권한이
              있어야 해요.
            </p>
            <p className={styles.warn}>{PRIVATE_NOTICE}</p>
          </ConfirmDialog>
        ) : (
          <></>
        )}
      </>
    );
  }

  const { repository, headSha }: SkillsRepository = repositoryQuery.data;
  const defaultBranch: string = repository.default_branch;
  const canWrite: boolean = repository.permissions?.push === true;
  const hasCommits: boolean = headSha !== "";
  return (
    <>
      {!canWrite ? <p>읽기 전용 토큰이라 스킬을 고칠 수는 없어요.</p> : <></>}
      {repository.private ? <p className={styles.warning}>{PRIVATE_NOTICE}</p> : <></>}
      {hasCommits ? (
        <>
          <VersionPicker repo={repo} defaultBranch={defaultBranch} saved={savedRef} value={gitRef} onChange={onRefChange} />
          <GroupPicker repo={repo} gitRef={gitRef === "" ? defaultBranch : gitRef} selected={groups} onChange={onGroupsChange} />
        </>
      ) : (
        <></>
      )}
    </>
  );
}

interface GroupPickerProps {
  repo: string;
  gitRef: string;
  selected: string[];
  onChange: (groups: string[]) => void;
}

function GroupPicker({ repo, gitRef, selected, onChange }: GroupPickerProps): JSX.Element {
  const entriesQuery: UseQueryResult<SharedSkillEntry[], Error> = useGetSkillEntries(repo, gitRef);
  if (entriesQuery.isPending) {
    return <></>;
  }
  if (entriesQuery.isLoadingError) {
    return <QueryErrorNotice error={entriesQuery.error} />;
  }
  const foundGroups: string[] = entriesQuery.data.map((entry: SharedSkillEntry): string => entry.group);
  // 엔진은 이 버전에 없는 그룹이 적혀 있으면 멈추므로, 없는 그룹도 보여 줘 뺄 수 있게 한다
  const groups: string[] = [...new Set([...foundGroups, ...selected])];
  if (groups.length === 0) {
    return <></>;
  }

  function changeGroup(group: string, isOn: boolean): void {
    if (isOn) {
      onChange([...selected, group]);
    } else {
      onChange(selected.filter((name: string): boolean => name !== group));
    }
  }

  return (
    <fieldset className={skillStyles.groups}>
      <legend className={styles.description}>쓸 그룹 · 고르지 않으면 모두 써요</legend>
      {groups.map(
        (group: string): JSX.Element => (
          <label key={group}>
            <input type="checkbox" checked={selected.includes(group)} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => changeGroup(group, event.target.checked)} />
            <span className={baseStyles.data}>{group}</span>
            {!foundGroups.includes(group) ? <span className={styles.warn}> (이 버전에 없어요. 고른 채 저장하면 엔진이 실행을 멈춰요)</span> : <></>}
          </label>
        ),
      )}
    </fieldset>
  );
}
