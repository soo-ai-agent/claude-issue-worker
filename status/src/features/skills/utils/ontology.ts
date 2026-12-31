import { findAliasProblems, findAppliesToProblems, findGroupProblems, findParentProblems, findUnreadProblems } from "@/features/skills/utils/ontology-problems";
import { parseVocabulary, readAppliesTo, type ParsedVocabulary } from "@/features/skills/utils/vocabulary";
import { MatchReason } from "@/features/skills/types/match-reason";
import type { DetectRule } from "@/features/skills/types/detect-rule";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

export interface Ontology {
  vocabulary: Vocabulary | null;
  skills: SkillNode[];
  problems: string[];
  recommendation: Recommendation;
}

const EVIDENCE_LIMIT: number = 3;

export function buildOntologyFromInputs(inputs: OntologyInputs, skills: readonly SharedSkill[]): Ontology {
  if (inputs.vocabularyText === null) {
    return buildOntology(null, skills, inputs.signals);
  }
  const { vocabulary, problems }: ParsedVocabulary = parseVocabulary(inputs.vocabularyText);
  const ontology: Ontology = buildOntology(vocabulary, skills, inputs.signals);
  const allProblems: Set<string> = new Set([...problems, ...ontology.problems]);
  return { ...ontology, problems: [...allProblems] };
}

export function buildOntology(vocabulary: Vocabulary | null, skills: readonly SharedSkill[], signals: ProjectSignals): Ontology {
  const terms: Term[] = vocabulary === null ? [] : vocabulary.terms;
  const termById: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const readProblems: string[] = [];
  const nodes: SkillNode[] = skills.map((skill: SharedSkill): SkillNode => makeSkillNode(skill, termById, readProblems));
  if (vocabulary === null) {
    return {
      vocabulary: null,
      skills: nodes,
      problems: [],
      recommendation: { projectTerms: [], skills: [], unclassified: [], groups: [] },
    };
  }
  return {
    vocabulary,
    skills: nodes,
    problems: [...findParentProblems(terms), ...findAliasProblems(terms), ...findUnreadProblems(skills), ...readProblems, ...findAppliesToProblems(nodes, terms), ...findGroupProblems(nodes)],
    recommendation: makeRecommendation(nodes, findProjectTerms(terms, termById, signals)),
  };
}

function makeSkillNode(skill: SharedSkill, termById: Map<string, Term>, problems: string[]): SkillNode {
  const { group, name, path, description }: SharedSkill = skill;
  let writtenIds: string[] | null;
  try {
    writtenIds = readAppliesTo(skill.text);
  } catch (error) {
    // 잘못 적은 스킬을 그룹 용어로 대신하면 틀린 것이 가려지므로, 맞는 용어가 없는 것으로 둔다
    problems.push(`스킬 ${group}/${name}: ${(error as Error).message}`);
    writtenIds = [];
  }
  const groupIds: string[] = termById.has(group) ? [group] : [];
  return {
    group,
    name,
    path,
    description,
    appliesTo: writtenIds ?? groupIds,
    hasAppliesTo: writtenIds !== null,
  };
}

function findProjectTerms(terms: readonly Term[], termById: Map<string, Term>, signals: ProjectSignals): TermMatch[] {
  const always: TermMatch[] = [];
  const detected: TermMatch[] = [];
  for (const term of terms) {
    if (term.isAlways) {
      always.push({ termId: term.id, reason: MatchReason.ALWAYS });
      continue;
    }
    const evidence: string[] | null = term.detect === null ? null : findEvidence(term.detect, signals);
    if (evidence !== null) {
      detected.push({ termId: term.id, reason: MatchReason.DETECTED, evidence });
    }
  }
  return addParentTerms([...always, ...detected], termById);
}

function findEvidence(rule: DetectRule, signals: ProjectSignals): string[] | null {
  const files: string[] = signals.paths.filter((path: string): boolean => rule.files.includes(getFileName(path)));
  if (rule.files.length > 0 && files.length === 0) {
    return null;
  }
  const deps: string[] = rule.deps.filter((name: string): boolean => signals.dependencies.includes(name) || signals.buildText.includes(name));
  if (rule.deps.length > 0 && deps.length === 0) {
    return null;
  }
  const extFiles: string[] = signals.paths.filter((path: string): boolean => rule.ext.some((ext: string): boolean => path.endsWith(ext)));
  if (rule.ext.length > 0 && extFiles.length === 0) {
    return null;
  }
  return [...files.slice(0, EVIDENCE_LIMIT), ...deps, ...extFiles.slice(0, EVIDENCE_LIMIT)];
}

export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function addParentTerms(matches: readonly TermMatch[], termById: Map<string, Term>): TermMatch[] {
  const allMatches: TermMatch[] = [...matches];
  const addedIds: Set<string> = new Set(matches.map((match: TermMatch): string => match.termId));
  const waitingIds: string[] = [...addedIds];
  while (waitingIds.length > 0) {
    const termId: string = waitingIds.shift()!;
    const parentIds: string[] = termById.get(termId)?.parentIds ?? [];
    for (const parentId of parentIds) {
      if (!termById.has(parentId) || addedIds.has(parentId)) {
        continue;
      }
      addedIds.add(parentId);
      waitingIds.push(parentId);
      allMatches.push({ termId: parentId, reason: MatchReason.INHERITED, viaTermId: termId });
    }
  }
  return allMatches;
}

function makeRecommendation(skills: readonly SkillNode[], projectTerms: TermMatch[]): Recommendation {
  const projectTermIds: string[] = projectTerms.map((match: TermMatch): string => match.termId);
  const recommended: RecommendedSkill[] = [];
  for (const skill of skills) {
    const matchedTermIds: string[] = skill.appliesTo.filter((id: string): boolean => projectTermIds.includes(id));
    if (matchedTermIds.length > 0) {
      recommended.push({ skill, matchedTermIds });
    }
  }
  const groups: Set<string> = new Set(recommended.map((item: RecommendedSkill): string => item.skill.group));
  return {
    projectTerms,
    skills: recommended,
    unclassified: skills.filter((skill: SkillNode): boolean => skill.appliesTo.length === 0),
    groups: [...groups].sort(),
  };
}
