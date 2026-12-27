import { useMemo } from "react";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetOntologyInputs } from "@/features/skills/hooks/use-get-ontology-inputs";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { Ontology } from "@/features/skills/types/ontology";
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
  const connection = useSkillsConnection();
  const skills = useConnectedSkills();
  const connected = skills.status === "success" ? skills.connected : null;
  const inputsQuery = useGetOntologyInputs(connected?.repo ?? "", connected?.readRef ?? "");
  const inputs = inputsQuery.data;
  const sharedSkills = connected?.skills ?? null;
  const ontology = useMemo(
    () => (inputs === undefined || sharedSkills === null ? null : buildOntologyFromInputs(inputs, sharedSkills)),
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
