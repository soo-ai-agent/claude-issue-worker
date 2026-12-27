import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { ontologyInputsOptions } from "@/features/skills/api/ontology";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";

export function useGetOntologyInputs(
  repo: string,
  ref: string,
): UseQueryResult<OntologyInputs, Error> {
  return useQuery(ontologyInputsOptions(repo, ref));
}
