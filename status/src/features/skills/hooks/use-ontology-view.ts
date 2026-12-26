import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetOntologyInputs } from "@/features/skills/hooks/use-get-ontology-inputs";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { ConnectedSkills } from "@/features/skills/types/connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { Ontology } from "@/features/skills/types/ontology";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import { buildOntologyFromInputs } from "@/features/skills/utils/ontology";

export type OntologyViewState =
  | SkillsUnavailableView
  | {
    readonly status: "success";
    readonly repo: string;
    readonly ontology: Ontology;
    readonly currentGroups: readonly string[];
  };

export function useOntologyView(): OntologyViewState {
  const connection: SkillsConnection = useSkillsConnection();
  const skills: ConnectedSkillsView = useConnectedSkills();
  const connected: ConnectedSkills | null = skills.status === "success" ? skills.connected : null;
  const inputsQuery: UseQueryResult<OntologyInputs, Error> = useGetOntologyInputs(connected?.repo ?? "", connected?.readRef ?? "");
  const inputs: OntologyInputs | undefined = inputsQuery.data;
  const sharedSkills: readonly SharedSkill[] | null = connected?.skills ?? null;
  const ontology: Ontology | null = useMemo(
    (): Ontology | null => (inputs === undefined || sharedSkills === null ? null : buildOntologyFromInputs(inputs, sharedSkills)),
    [inputs, sharedSkills],
  );

  if (skills.status !== "success") {
    return skills;
  }
  if (inputsQuery.isLoadingError) {
    return { status: "error", error: inputsQuery.error };
  }
  if (ontology === null) {
    return { status: "pending" };
  }
  return { status: "success", repo: skills.connected.repo, ontology: ontology, currentGroups: connection.source.groups };
}
