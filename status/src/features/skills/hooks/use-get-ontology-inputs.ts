import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import { ontologyInputsOptions } from "@/features/skills/api/ontology";

export function useGetOntologyInputs(repo: string, ref: string): UseQueryResult<OntologyInputs, Error> {
  return useQuery(ontologyInputsOptions(repo, ref));
}
