import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetRepository } from "@/features/skills/hooks/use-get-repository";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { skillsGroupsSettings } from "@/features/skills/utils/skill-settings";
import type { Repository } from "@/types/github/repository";

/** 이 저장소에서 찾은 용어 하나입니다. */
export interface ProjectTerm {
  readonly match: TermMatch;
  readonly label: string;
  // 어느 맞은 용어를 거쳐 왔는지. 거쳐 오지 않았으면 null
  readonly viaLabel: string | null;
}

export interface OntologyRecommendationView {
  readonly projectTerms: readonly ProjectTerm[];
  // 추천 그룹이 지금 설정과 같은지
  readonly isSame: boolean;
  // hidden: 바꿀 것이 없다. readonly: 토큰이 설정을 바꿀 수 없다. ready: 누를 수 있다. waiting: 권한을 읽는 중이라 아직 못 누른다
  readonly action: "hidden" | "readonly" | "waiting" | "ready";
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  // 추천 그룹을 설정에 저장한다. onSettled 는 성공하든 실패하든 끝나면 부른다
  readonly apply: (onSettled: () => void) => void;
}

function actionOf(hasChange: boolean, repositoryQuery: UseQueryResult<Repository, Error>): OntologyRecommendationView["action"] {
  if (!hasChange) {
    return "hidden";
  }
  if (repositoryQuery.data?.permissions?.push === true) {
    return "ready";
  }
  return repositoryQuery.isPending ? "waiting" : "readonly";
}

/** 이 저장소에 맞는 스킬 그룹 추천과, 추천대로 설정을 바꾸는 일입니다. */
export function useOntologyRecommendation(vocabulary: Vocabulary, recommendation: Recommendation, currentGroups: readonly string[]): OntologyRecommendationView {
  // 설정은 작업 저장소의 .github/claude.yml 에 커밋하므로 작업 저장소에 쓸 수 있어야 한다
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const labelOf: ReadonlyMap<string, string> = new Map(vocabulary.terms.map((term: Term): [string, string] => [term.id, term.label]));
  const isSame: boolean = currentGroups.toSorted().join(",") === recommendation.groups.join(",");

  function apply(onSettled: () => void): void {
    save.mutate(skillsGroupsSettings(recommendation.groups), { onSettled: onSettled });
  }

  return {
    projectTerms: recommendation.projectTerms.map((match: TermMatch): ProjectTerm => ({
      match: match,
      label: labelOf.get(match.termId) ?? match.termId,
      viaLabel: match.via === null ? null : labelOf.get(match.via) ?? match.via,
    })),
    isSame: isSame,
    action: actionOf(!isSame && recommendation.groups.length > 0, repositoryQuery),
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    apply: apply,
  };
}
