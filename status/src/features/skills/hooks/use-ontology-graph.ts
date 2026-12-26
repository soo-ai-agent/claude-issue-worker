import { useMemo, useState } from "react";
import { type NavigateFunction, useNavigate } from "react-router-dom";

import { getSkillPath } from "@/config/paths";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { type OntologyDrawing, makeOntologyDrawing, type OntologyTermRow, makeOntologyTermRows } from "@/features/skills/utils/ontology-drawing";
import { buildOntologyGraph, layoutOntology, type OntologyGraphData } from "@/features/skills/utils/ontology-graph";

const MAX_NODES: number = 300;

export interface OntologyGraphView {
  readonly termsOnly: boolean;
  readonly changeTermsOnly: (termsOnly: boolean) => void;
  readonly nodeCount: number;
  readonly isTooLarge: boolean;
  readonly drawing: OntologyDrawing;
  readonly summary: string;
  readonly rows: readonly OntologyTermRow[];
  readonly openSkill: (skill: SkillNode) => void;
}

export function useOntologyGraph(vocabulary: Vocabulary, skills: readonly SkillNode[], recommendation: Recommendation): OntologyGraphView {
  const navigate: NavigateFunction = useNavigate();
  const [termsOnly, setTermsOnly] = useState<boolean>(false);
  const projectTermIds: ReadonlySet<string> = useMemo(
    (): ReadonlySet<string> => new Set(recommendation.projectTerms.map((match: TermMatch): string => match.termId)),
    [recommendation],
  );
  const graph: OntologyGraphData = useMemo(
    (): OntologyGraphData => buildOntologyGraph(vocabulary, skills, projectTermIds, recommendation.skills, termsOnly),
    [vocabulary, skills, projectTermIds, recommendation, termsOnly],
  );
  const drawing: OntologyDrawing = useMemo((): OntologyDrawing => makeOntologyDrawing(graph, layoutOntology(graph)), [graph]);

  function openSkill(skill: SkillNode): void {
    void navigate(getSkillPath(skill.group, skill.name));
  }

  return {
    termsOnly: termsOnly,
    changeTermsOnly: setTermsOnly,
    nodeCount: graph.nodes.length,
    isTooLarge: graph.nodes.length > MAX_NODES,
    drawing: drawing,
    summary: `분류 그래프 — 용어 ${vocabulary.terms.length}개 중 이 저장소에 맞는 용어 ${projectTermIds.size}개, `
      + `스킬 ${skills.length}개 중 추천 스킬 ${recommendation.skills.length}개`,
    rows: makeOntologyTermRows(vocabulary, skills, projectTermIds),
    openSkill: openSkill,
  };
}
