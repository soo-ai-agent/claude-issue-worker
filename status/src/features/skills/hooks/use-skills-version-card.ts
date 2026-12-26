import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { SkillsVersions } from "@/features/skills/types/skills-versions";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { skillsRefSettings } from "@/features/skills/utils/skill-settings";
import { versionKindOf } from "@/features/skills/utils/skill-source";
import { VersionKind } from "@/features/skills/types/version-kind";

export interface SkillsVersionCardView {
  readonly kind: VersionKind;
  readonly followsDefault: boolean;
  readonly followsOther: boolean;
  readonly isLatest: boolean;
  readonly canUpgrade: boolean;
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  readonly upgrade: (onSettled: () => void) => void;
}

export function useSkillsVersionCard(repo: string, pinnedRef: string, skillsRepository: SkillsRepository): SkillsVersionCardView {
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(repo);
  const kind: VersionKind = versionKindOf(pinnedRef, skillsRepository.repository.default_branch, versionsQuery.data?.branches ?? [], versionsQuery.data?.tags ?? []);
  const followsDefault: boolean = kind === VersionKind.DEFAULT;
  const isLatest: boolean = followsDefault || pinnedRef === skillsRepository.headSha;
  const isKindUnknown: boolean = kind === VersionKind.CUSTOM && versionsQuery.isPending;

  function upgrade(onSettled: () => void): void {
    save.mutate(skillsRefSettings(skillsRepository.headSha), { onSettled: onSettled });
  }

  return {
    kind: kind,
    followsDefault: followsDefault,
    followsOther: kind === VersionKind.BRANCH,
    isLatest: isLatest,
    canUpgrade: (!isLatest || followsDefault) && skillsRepository.headSha !== "" && !save.isPending && !isKindUnknown,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    upgrade: upgrade,
  };
}
