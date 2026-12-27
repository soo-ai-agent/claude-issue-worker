// 용어집과 스킬을 그래프로 바꾼다. 점은 용어와 스킬, 선은 「상위 용어」 와 「스킬이 맞는 용어」 다
import type { RecommendedSkill, SkillNode, Term, Vocabulary } from "@/features/skills/types";
import type { GraphEdge } from "@/types/shared";

export enum NodeKind {
  TERM = "term",
  SKILL = "skill",
}

export enum EdgeKind {
  // 용어에서 그 상위 용어로 가는 선
  IS_A = "is-a",
  // 스킬에서 스킬이 적은 용어로 가는 선
  APPLIES_TO = "applies-to",
  // 스킬이 용어를 적지 않아 그룹 이름의 용어로 대신 이은 선
  GROUP = "group",
}

export interface OntologyGraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  title: string;
  // 이 저장소에 맞는 용어나 추천 스킬이면 참이다
  isMatched: boolean;
  skill: SkillNode | null;
}

export interface OntologyGraphEdge extends GraphEdge {
  kind: EdgeKind;
  isMatched: boolean;
}

export interface OntologyGraphData {
  nodes: OntologyGraphNode[];
  edges: OntologyGraphEdge[];
}

export function buildOntologyGraph(
  vocabulary: Vocabulary,
  skills: SkillNode[],
  projectTermIds: Set<string>,
  recommended: RecommendedSkill[],
  termsOnly: boolean,
): OntologyGraphData {
  const nodes: OntologyGraphNode[] = [];
  const edges: OntologyGraphEdge[] = [];
  const termIds = vocabulary.terms.map((term) => term.id);
  const recommendedNames = recommended.map((item) => getFullName(item.skill));

  // 용어집에 없는 용어로는 선을 긋지 않고, 같은 용어가 두 번 적혀도 선은 하나만 긋는다
  function pickKnownTermIds(ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    return uniqueIds.filter((id) => termIds.includes(id));
  }

  for (const term of vocabulary.terms) {
    const isMatched = projectTermIds.has(term.id);
    nodes.push(makeTermNode(term, isMatched));
    for (const parentId of pickKnownTermIds(term.parentIds)) {
      edges.push({
        source: `term:${term.id}`,
        target: `term:${parentId}`,
        kind: EdgeKind.IS_A,
        isMatched: isMatched && projectTermIds.has(parentId),
      });
    }
  }
  if (termsOnly) {
    return { nodes, edges };
  }

  for (const skill of skills) {
    const isMatched = recommendedNames.includes(getFullName(skill));
    nodes.push(makeSkillNode(skill, isMatched));
    for (const termId of pickKnownTermIds(skill.appliesTo)) {
      edges.push({
        source: `skill:${getFullName(skill)}`,
        target: `term:${termId}`,
        kind: skill.hasAppliesTo ? EdgeKind.APPLIES_TO : EdgeKind.GROUP,
        isMatched: isMatched && projectTermIds.has(termId),
      });
    }
  }
  return { nodes, edges };
}

function makeTermNode(term: Term, isMatched: boolean): OntologyGraphNode {
  const titleLines = [`${term.label} (${term.id})`];
  if (term.description !== "") {
    titleLines.push(term.description);
  }
  if (term.aliases.length > 0) {
    titleLines.push(`다른 이름: ${term.aliases.join(", ")}`);
  }
  return {
    id: `term:${term.id}`,
    kind: NodeKind.TERM,
    label: term.label,
    title: titleLines.join("\n"),
    isMatched,
    skill: null,
  };
}

function makeSkillNode(skill: SkillNode, isMatched: boolean): OntologyGraphNode {
  const fullName = getFullName(skill);
  return {
    id: `skill:${fullName}`,
    kind: NodeKind.SKILL,
    label: fullName,
    title: skill.description === "" ? fullName : `${fullName}\n${skill.description}`,
    isMatched,
    skill,
  };
}

function getFullName(skill: SkillNode): string {
  return `${skill.group}/${skill.name}`;
}
