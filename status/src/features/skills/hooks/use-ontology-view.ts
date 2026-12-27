import { ontologyInputsOptions } from "@/features/skills/api/ontology";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { buildOntologyFromInputs } from "@/features/skills/utils/ontology";
import type { SkillsUnavailableView, Ontology } from "@/features/skills/types";

export type OntologyViewState =
  | SkillsUnavailableView
  | {
      status: "success";
      repo: string;
      ontology: Ontology;
      currentGroups: string[];
    };

export function useOntologyView(): OntologyViewState {
  const connection = useSkillsConnection();
  const skills = useConnectedSkills();
  const connected = skills.status === "success" ? skills.connected : null;
  const inputsQuery = useQuery(
    ontologyInputsOptions(connected?.repo ?? "", connected?.readRef ?? ""),
  );
  const inputs = inputsQuery.data;
  const sharedSkills = connected?.skills ?? null;
  const ontology = useMemo(
    () =>
      inputs === undefined || sharedSkills === null
        ? null
        : buildOntologyFromInputs(inputs, sharedSkills),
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
  return {
    status: "success",
    repo: skills.connected.repo,
    ontology,
    currentGroups: connection.source.groups,
  };
}
