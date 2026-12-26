import type { UseMutationResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export interface SkillsRepositorySettingsView {
  readonly values: Readonly<Record<string, string>>;
  // 저장된 연결이 바뀌면 달라지는 값. 연결 카드를 새로 그리는 key 로 쓴다
  readonly connectionKey: string;
  readonly save: UseMutationResult<void, Error, Readonly<Record<string, string>>>;
  readonly repo: string;
  readonly pinnedRef: string;
  // 저장된 저장소에서 읽은 것. 연결하지 않았거나 읽는 중이거나 못 읽었으면 null
  readonly skillsRepository: SkillsRepository | null;
}

/** 저장된 공유 스킬 저장소와, 연결을 저장하는 변경입니다. */
export function useSkillsRepositorySettings(): SkillsRepositorySettingsView {
  const connection: SkillsConnection = useSkillsConnection();
  const { repo, pinnedRef, groups, repository } = connection.source;
  // 저장하면 connectionKey 가 바뀌어 연결 카드가 새로 그려진다. 「저장했어요」가 그 뒤에도 남게 저장 상태를 여기서 든다
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  return {
    values: connection.settings.status === "success" ? connection.settings.data : {},
    connectionKey: `${repo}@${pinnedRef}#${groups.join(",")}`,
    save: save,
    repo: repo,
    pinnedRef: pinnedRef,
    skillsRepository: repo !== "" && repository.status === "success" ? repository.data : null,
  };
}
