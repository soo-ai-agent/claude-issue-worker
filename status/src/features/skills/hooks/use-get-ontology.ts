import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

import { fetchProjectSignals, fetchVocabulary, ontologyQueryKeys } from "@/api/ontology";
import type { SharedSkill } from "@/api/shared-skills";
import type { SkillsSource } from "@/features/settings/hooks/use-skills-source";
import type { Ontology, ProjectSignals } from "@/features/skills/types/ontology";
import { buildOntology, type ParsedVocabulary, parseVocabulary } from "@/features/skills/utils/ontology";

interface OntologyInputs {
  readonly vocabularyText: string | null;
  readonly signals: ProjectSignals;
}

/**
 * 공유 스킬 저장소의 용어집과 스킬, 작업 저장소의 근거로 분류 그래프와 추천을 만듭니다.
 * 스킬 목록은 source 가 이미 읽은 것을 써요. 저장소나 스킬 목록이 없으면 읽지 않습니다.
 */
export function useGetOntology(source: SkillsSource): UseQueryResult<Ontology, Error> {
  const skills: readonly SharedSkill[] | undefined = source.sharedQuery.data;
  // 스킬 목록이 바뀌면 다시 읽지 않고 합치기만 새로 한다
  const select = useCallback((inputs: OntologyInputs): Ontology => {
    const parsed: ParsedVocabulary | null = inputs.vocabularyText === null ? null : parseVocabulary(inputs.vocabularyText);
    const ontology: Ontology = buildOntology(parsed?.vocabulary ?? null, skills ?? [], inputs.signals);
    return { ...ontology, problems: [...(parsed?.problems ?? []), ...ontology.problems] };
  }, [skills]);
  return useQuery({
    queryKey: ontologyQueryKeys.ontology(source.repo, source.readRef),
    queryFn: async (): Promise<OntologyInputs> => {
      const [vocabularyText, signals] = await Promise.all([fetchVocabulary(source.repo, source.readRef), fetchProjectSignals()]);
      return { vocabularyText: vocabularyText, signals: signals };
    },
    select: select,
    enabled: source.repo !== "" && source.readRef !== "" && skills !== undefined,
  });
}
