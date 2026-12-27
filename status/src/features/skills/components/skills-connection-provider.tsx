import type { ReactNode } from "react";

import { SkillsConnectionContext } from "@/features/skills/hooks/use-skills-connection";
import { useSkillsConnectionProvider } from "@/features/skills/hooks/use-skills-connection-provider";

export function SkillsConnectionProvider({ children }: { children: ReactNode }) {
  const connection = useSkillsConnectionProvider();
  return (
    <SkillsConnectionContext.Provider value={connection}>
      {children}
    </SkillsConnectionContext.Provider>
  );
}
