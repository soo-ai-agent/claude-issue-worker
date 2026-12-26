import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetRepository } from "@/features/skills/hooks/use-get-repository";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { makeGroupsSettings } from "@/features/skills/utils/skill-settings";
import type { Repository } from "@/types/github/repository";

export interface ProjectTerm {
  readonly match: TermMatch;
  readonly label: string;
  readonly viaLabel: string | null;
}

export interface OntologyRecommendationView {
  readonly projectTerms: readonly ProjectTerm[];
  readonly isSame: boolean;
  readonly buttonState: "hidden" | "readonly" | "waiting" | "ready";
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  readonly apply: (onSettled: () => void) => void;
}

function getButtonState(hasChange: boolean, repositoryQuery: UseQueryResult<Repository, Error>): OntologyRecommendationView["buttonState"] {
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
  const labelById: ReadonlyMap<string, string> = new Map(vocabulary.terms.map((term: Term): [string, string] => [term.id, term.label]));
  const isSame: boolean = currentGroups.toSorted().join(",") === recommendation.groups.join(",");

  function getTermLabel(termId: string): string {
    return labelById.get(termId) ?? termId;
  }

  function apply(onSettled: () => void): void {
    save.mutate(makeGroupsSettings(recommendation.groups), { onSettled: onSettled });
  }

  return {
    projectTerms: recommendation.projectTerms.map((match: TermMatch): ProjectTerm => ({
      match: match,
      label: getTermLabel(match.termId),
      viaLabel: match.viaTermId === null ? null : getTermLabel(match.viaTermId),
    })),
    isSame: isSame,
    buttonState: getButtonState(!isSame && recommendation.groups.length > 0, repositoryQuery),
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    apply: apply,
  };
}
