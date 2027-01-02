import type { RecommendedSkill, SkillNode, Term, Vocabulary } from "@/features/skills/types";
import type { GraphEdge } from "@/types/shared";

export enum NodeKind {
  TERM = "term",
  SKILL = "skill",
}

export enum EdgeKind {
  IS_A = "is-a",
  APPLIES_TO = "applies-to",
  GROUP = "group",
}

interface GraphNodeBase {
  id: string;
  label: string;
  title: string;
  isMatched: boolean;
}

interface TermGraphNode extends GraphNodeBase {
  kind: NodeKind.TERM;
}

interface SkillGraphNode extends GraphNodeBase {
  kind: NodeKind.SKILL;
  skill: SkillNode;
}

export type OntologyGraphNode = TermGraphNode | SkillGraphNode;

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

function makeTermGraphNode(term: Term, isMatched: boolean): TermGraphNode {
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
  };
}

function makeSkillGraphNode(skill: SkillNode, isMatched: boolean): SkillGraphNode {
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
