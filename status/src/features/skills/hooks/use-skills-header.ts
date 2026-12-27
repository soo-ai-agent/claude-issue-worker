import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function useSkillsHeader(): boolean {
  const connection = useSkillsConnection();
  return (
    connection.source.repository.status === "success" &&
    connection.source.repository.data?.repository.permissions?.push === true
  );
}
