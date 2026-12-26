import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetRepository } from "@/features/skills/hooks/use-get-repository";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { skillsGroupsSettings } from "@/features/skills/utils/skill-settings";
import type { Repository } from "@/types/github/repository";

export interface ProjectTerm {
  readonly match: TermMatch;
  readonly label: string;
  readonly viaLabel: string | null;
}

export interface OntologyRecommendationView {
  readonly projectTerms: readonly ProjectTerm[];
  readonly isSame: boolean;
  readonly action: "hidden" | "readonly" | "waiting" | "ready";
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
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

export function useOntologyRecommendation(vocabulary: Vocabulary, recommendation: Recommendation, currentGroups: readonly string[]): OntologyRecommendationView {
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
