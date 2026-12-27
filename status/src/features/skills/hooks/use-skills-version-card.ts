import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { makeRefSettings } from "@/features/skills/utils/skill-settings";
import { getVersionKind } from "@/features/skills/utils/skill-source";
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
  const save = useChangeSettings();
  const versionsQuery = useGetSkillsVersions(repo);
  const kind = getVersionKind(pinnedRef, skillsRepository.repository.default_branch, versionsQuery.data?.branches ?? [], versionsQuery.data?.tags ?? []);
  const followsDefault = kind === VersionKind.DEFAULT;
  const isLatest = followsDefault || pinnedRef === skillsRepository.headSha;
  const isKindUnknown = kind === VersionKind.CUSTOM && versionsQuery.isPending;

  function upgrade(onSettled: () => void) {
    save.mutate(makeRefSettings(skillsRepository.headSha), { onSettled: onSettled });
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
