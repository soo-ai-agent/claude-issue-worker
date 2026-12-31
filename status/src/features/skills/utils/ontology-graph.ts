import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import type { GraphEdge } from "@/types/graph-edge";

export enum NodeKind {
  TERM = "term",
  SKILL = "skill",
}

export enum EdgeKind {
  IS_A = "is-a",
  APPLIES_TO = "applies-to",
  GROUP = "group",
}

export interface OntologyGraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  title: string;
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
  skills: readonly SkillNode[],
  projectTermIds: Set<string>,
  recommended: readonly RecommendedSkill[],
  isTermsOnly: boolean,
): OntologyGraphData {
  const nodes: OntologyGraphNode[] = [];
  const edges: OntologyGraphEdge[] = [];
  const termIds: string[] = vocabulary.terms.map((term: Term): string => term.id);
  const recommendedNames: string[] = recommended.map((item: RecommendedSkill): string => getFullName(item.skill));

  function pickKnownTermIds(ids: readonly string[]): string[] {
    const uniqueIds: string[] = [...new Set(ids)];
    return uniqueIds.filter((id: string): boolean => termIds.includes(id));
  }

  for (const term of vocabulary.terms) {
    const isMatched: boolean = projectTermIds.has(term.id);
    nodes.push(makeTermGraphNode(term, isMatched));
    for (const parentId of pickKnownTermIds(term.parentIds)) {
      edges.push({
        source: `term:${term.id}`,
        target: `term:${parentId}`,
        kind: EdgeKind.IS_A,
        isMatched: isMatched && projectTermIds.has(parentId),
      });
    }
  }
  if (isTermsOnly) {
    return { nodes, edges };
  }

  for (const skill of skills) {
    const isMatched: boolean = recommendedNames.includes(getFullName(skill));
    nodes.push(makeSkillGraphNode(skill, isMatched));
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

function makeTermGraphNode(term: Term, isMatched: boolean): OntologyGraphNode {
  const titleLines: string[] = [`${term.label} (${term.id})`];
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

function makeSkillGraphNode(skill: SkillNode, isMatched: boolean): OntologyGraphNode {
  const fullName: string = getFullName(skill);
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
