import { useMemo, useState } from "react";
import { type NavigateFunction, useNavigate } from "react-router-dom";

import { skillPath } from "@/config/paths";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { type OntologyDrawing, ontologyDrawingOf, type OntologyTermRow, ontologyTermRowsOf } from "@/features/skills/utils/ontology-drawing";
import { buildOntologyGraph, layoutOntology, type OntologyGraphData } from "@/features/skills/utils/ontology-graph";

// 배치가 노드 쌍을 모두 보므로(O(n²)) 이보다 많으면 그리지 않고 표로 보게 한다
const MAX_NODES: number = 300;

export interface OntologyGraphView {
  // 스킬 점을 빼고 용어만 그릴지
  readonly termsOnly: boolean;
  readonly changeTermsOnly: (termsOnly: boolean) => void;
  readonly nodeCount: number;
  // 점이 많아 그래프를 그리지 않는다
  readonly isTooLarge: boolean;
  readonly drawing: OntologyDrawing;
  // 그래프가 무엇인지 화면 낭독기에 알리는 한 문장
  readonly summary: string;
  readonly rows: readonly OntologyTermRow[];
  readonly openSkill: (skill: SkillNode) => void;
}

/** 용어집과 스킬로 분류 그래프의 배치와 표를 만듭니다. */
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
  // 점이 수백 개면 배치가 눈에 띄게 느려, 그래프가 바뀔 때만 다시 계산한다
  const drawing: OntologyDrawing = useMemo((): OntologyDrawing => ontologyDrawingOf(graph, layoutOntology(graph)), [graph]);

  function openSkill(skill: SkillNode): void {
    void navigate(skillPath(skill.group, skill.name));
  }

  return {
    termsOnly: termsOnly,
    changeTermsOnly: setTermsOnly,
    nodeCount: graph.nodes.length,
    isTooLarge: graph.nodes.length > MAX_NODES,
    drawing: drawing,
    summary: `분류 그래프 — 용어 ${vocabulary.terms.length}개 중 이 저장소에 맞는 용어 ${projectTermIds.size}개, `
      + `스킬 ${skills.length}개 중 추천 스킬 ${recommendation.skills.length}개`,
    rows: ontologyTermRowsOf(vocabulary, skills, projectTermIds),
    openSkill: openSkill,
  };
}
