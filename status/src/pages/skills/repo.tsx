import type { JSX } from "react";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function SkillsRepoRoute(): JSX.Element {
  const { repo, pinnedRef, groups, repository }: SkillsConnection = useSkillsConnection();
  const skillsRepository: SkillsRepository | null = repository.status === "success" ? repository.data : null;
  return (
    <>
      <SkillsConnectCard saved={{ repo, ref: pinnedRef, groups }} />
      {repo !== "" && skillsRepository !== null ? <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} /> : <></>}
    </>
  );
}
