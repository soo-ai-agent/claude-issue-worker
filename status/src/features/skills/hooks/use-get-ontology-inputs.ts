import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { ontologyInputsOptions } from "@/features/skills/api/ontology";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";

/** 분류 그래프와 추천을 만들 재료를 읽습니다. 저장소나 버전이 빈 글자면 읽지 않습니다. */
export function useGetOntologyInputs(repo: string, ref: string): UseQueryResult<OntologyInputs, Error> {
  return useQuery(ontologyInputsOptions(repo, ref));
}
