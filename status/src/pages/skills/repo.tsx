import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function SkillsRepoRoute() {
  const { repo, pinnedRef, groups, repository } = useSkillsConnection();
  const skillsRepository = repository.status === "success" ? repository.data : null;
  return (
    <>
      <SkillsConnectCard saved={{ repo, ref: pinnedRef, groups }} />
      {repo !== "" && skillsRepository !== null && (
        <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />
      )}
    </>
  );
}
