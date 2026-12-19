import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { SharedSkillPulls } from "@/features/settings/components/shared-skill-pulls";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";

export function SkillPullsRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => <SharedSkillPulls repo={connected.repo} />}
    </SkillsGate>
  );
}
