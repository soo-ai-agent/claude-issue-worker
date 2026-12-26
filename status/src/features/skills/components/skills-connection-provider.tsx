import type { JSX, ReactNode } from "react";

import { SkillsConnectionContext } from "@/features/skills/hooks/use-skills-connection";
import { useSkillsConnectionProvider } from "@/features/skills/hooks/use-skills-connection-provider";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export function SkillsConnectionProvider({ children }: { children: ReactNode }): JSX.Element {
  const connection: SkillsConnection = useSkillsConnectionProvider();
  return <SkillsConnectionContext.Provider value={connection}>{children}</SkillsConnectionContext.Provider>;
}
