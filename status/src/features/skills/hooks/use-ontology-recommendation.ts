import type { UseQueryResult } from "@tanstack/react-query";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useGetRepository } from "@/features/skills/hooks/use-get-repository";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { makeGroupsSettings } from "@/features/skills/utils/skill-settings";
import type { Repository } from "@/types/github/repository";

export interface ProjectTerm {
  match: TermMatch;
  label: string;
  viaLabel: string | null;
}

export interface OntologyRecommendationView {
  projectTerms: ProjectTerm[];
  isSame: boolean;
  buttonState: "hidden" | "readonly" | "waiting" | "ready";
  isSaving: boolean;
  isSaved: boolean;
  saveError: Error | null;
  apply: (onSettled: () => void) => void;
}

function getButtonState(
  hasChange: boolean,
  repositoryQuery: UseQueryResult<Repository, Error>,
): OntologyRecommendationView["buttonState"] {
  if (!hasChange) {
    return "hidden";
  }
  if (repositoryQuery.data?.permissions?.push === true) {
    return "ready";
  }
  return repositoryQuery.isPending ? "waiting" : "readonly";
}

export function useOntologyRecommendation(
  vocabulary: Vocabulary,
  recommendation: Recommendation,
  currentGroups: string[],
): OntologyRecommendationView {
  const repositoryQuery = useGetRepository();
  const save = useChangeSettings();
  const labelById = new Map(
    vocabulary.terms.map((term): [string, string] => [term.id, term.label]),
  );
  const isSame = currentGroups.toSorted().join(",") === recommendation.groups.join(",");

  function getTermLabel(termId: string): string {
    return labelById.get(termId) ?? termId;
  }

  function apply(onSettled: () => void) {
    save.mutate(makeGroupsSettings(recommendation.groups), { onSettled });
  }

  return {
    projectTerms: recommendation.projectTerms.map((match): ProjectTerm => ({
      match,
      label: getTermLabel(match.termId),
      viaLabel: match.viaTermId === null ? null : getTermLabel(match.viaTermId),
    })),
    isSame,
    buttonState: getButtonState(!isSame && recommendation.groups.length > 0, repositoryQuery),
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
    apply,
  };
}
