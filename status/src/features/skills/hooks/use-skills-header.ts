import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export function useSkillsHeader(): boolean {
  const connection: SkillsConnection = useSkillsConnection();
  return connection.source.repository.status === "success" && connection.source.repository.data?.repository.permissions?.push === true;
}
