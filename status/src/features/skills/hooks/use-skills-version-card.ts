import { skillsVersionsOptions } from "@/features/skills/api/skill-sources";
import { useQuery } from "@tanstack/react-query";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { makeRefSettings } from "@/features/skills/utils/skill-settings";
import { getVersionKind } from "@/features/skills/utils/skill-source";
import { type SkillsRepository, VersionKind } from "@/features/skills/types";

export interface SkillsVersionCardView {
  kind: VersionKind;
  followsDefault: boolean;
  followsOther: boolean;
  isLatest: boolean;
  canUpgrade: boolean;
  isSaving: boolean;
  isSaved: boolean;
  saveError: Error | null;
  upgrade: (onSettled: () => void) => void;
}

export function useSkillsVersionCard(
  repo: string,
  pinnedRef: string,
  skillsRepository: SkillsRepository,
): SkillsVersionCardView {
  const save = useChangeSettings();
  const versionsQuery = useQuery(skillsVersionsOptions(repo));
  const kind = getVersionKind(
    pinnedRef,
    skillsRepository.repository.default_branch,
    versionsQuery.data?.branches ?? [],
    versionsQuery.data?.tags ?? [],
  );
  const followsDefault = kind === VersionKind.DEFAULT;
  const isLatest = followsDefault || pinnedRef === skillsRepository.headSha;
  const isKindUnknown = kind === VersionKind.CUSTOM && versionsQuery.isPending;

  function upgrade(onSettled: () => void) {
    save.mutate(makeRefSettings(skillsRepository.headSha), { onSettled });
  }

  return {
    kind,
    followsDefault,
    followsOther: kind === VersionKind.BRANCH,
    isLatest,
    canUpgrade:
      (!isLatest || followsDefault) &&
      skillsRepository.headSha !== "" &&
      !save.isPending &&
      !isKindUnknown,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    upgrade,
  };
}
