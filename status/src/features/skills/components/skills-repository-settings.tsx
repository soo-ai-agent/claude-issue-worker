import type { JSX } from "react";

import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { type SkillsRepositorySettingsView, useSkillsRepositorySettings } from "@/features/skills/hooks/use-skills-repository-settings";

/** 공유 스킬 저장소를 연결하고, 저장된 버전을 올리는 화면입니다. */
export function SkillsRepositorySettings(): JSX.Element {
  const view: SkillsRepositorySettingsView = useSkillsRepositorySettings();
  return (
    <>
      <SkillsConnectCard key={view.connectionKey} values={view.values} save={view.save} />
      {/* 저장된 저장소를 읽는 중이거나 못 읽을 때의 안내는 연결 카드가 한 번만 한다 */}
      {view.skillsRepository === null
        ? null
        : <SkillsVersionCard repo={view.repo} pinnedRef={view.pinnedRef} skillsRepository={view.skillsRepository} />}
    </>
  );
}
