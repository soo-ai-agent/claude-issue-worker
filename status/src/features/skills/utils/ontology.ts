import { findAliasProblems, findAppliesToProblems, findGroupProblems, findParentProblems, findUnreadProblems } from "@/features/skills/utils/ontology-problems";
import { parseVocabulary, readAppliesTo, type AppliesTo, type ParsedVocabulary } from "@/features/skills/utils/vocabulary";
import { MatchReason } from "@/features/skills/types";
import type { DetectRule, ProjectSignals, Recommendation, RecommendedSkill, SharedSkill, SkillNode, Term, TermMatch, Vocabulary } from "@/features/skills/types";

export interface Ontology {
  vocabulary: Vocabulary;
  skills: SkillNode[];
  problems: string[];
  recommendation: Recommendation;
}

const EVIDENCE_LIMIT: number = 3;

export function buildOntologyFromText(vocabularyText: string, skills: readonly SharedSkill[], signals: ProjectSignals): Ontology {
  const { vocabulary, problems }: ParsedVocabulary = parseVocabulary(vocabularyText);
  const ontology: Ontology = buildOntology(vocabulary, skills, signals);
  const allProblems: Set<string> = new Set([...problems, ...ontology.problems]);
  return { ...ontology, problems: [...allProblems] };
}

export function buildOntology(vocabulary: Vocabulary, skills: readonly SharedSkill[], signals: ProjectSignals): Ontology {
  const { terms }: Vocabulary = vocabulary;
  const termById: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const readProblems: string[] = [];
  const nodes: SkillNode[] = skills.map((skill: SharedSkill): SkillNode => makeSkillNode(skill, termById, readProblems));
  return {
    vocabulary,
    skills: nodes,
    problems: [...findParentProblems(terms), ...findAliasProblems(terms), ...findUnreadProblems(skills), ...readProblems, ...findAppliesToProblems(nodes, terms), ...findGroupProblems(nodes)],
    recommendation: makeRecommendation(nodes, findProjectTerms(terms, termById, signals)),
  };
}

function makeSkillNode(skill: SharedSkill, termById: Map<string, Term>, problems: string[]): SkillNode {
  const { group, name, path, description }: SharedSkill = skill;
  const { termIds, problem }: AppliesTo = readAppliesTo(skill.text);
  if (problem !== "") {
    problems.push(`스킬 ${group}/${name}: ${problem}`);
  }
  const groupIds: string[] = termById.has(group) ? [group] : [];
  const hasAppliesTo: boolean = termIds.length > 0 || problem !== "";
  return { group, name, path, description, appliesTo: hasAppliesTo ? termIds : groupIds, hasAppliesTo };
}

function findProjectTerms(terms: readonly Term[], termById: Map<string, Term>, signals: ProjectSignals): TermMatch[] {
  const always: TermMatch[] = [];
  const detected: TermMatch[] = [];
  for (const term of terms) {
    if (term.isAlways) {
      always.push({ termId: term.id, reason: MatchReason.ALWAYS });
      continue;
    }
    const evidence: string[] = findEvidence(term.detect, signals);
    if (evidence.length > 0) {
      detected.push({ termId: term.id, reason: MatchReason.DETECTED, evidence });
    }
  }
  return addParentTerms([...always, ...detected], termById);
}

function findEvidence(rule: DetectRule, signals: ProjectSignals): string[] {
  const files: string[] = signals.paths.filter((path: string): boolean => rule.files.includes(getFileName(path)));
  if (rule.files.length > 0 && files.length === 0) {
    return [];
  }
  const deps: string[] = rule.deps.filter((name: string): boolean => signals.dependencies.includes(name) || signals.buildText.includes(name));
  if (rule.deps.length > 0 && deps.length === 0) {
    return [];
  }
  const extFiles: string[] = signals.paths.filter((path: string): boolean => rule.ext.some((ext: string): boolean => path.endsWith(ext)));
  if (rule.ext.length > 0 && extFiles.length === 0) {
    return [];
  }
  return [...files.slice(0, EVIDENCE_LIMIT), ...deps, ...extFiles.slice(0, EVIDENCE_LIMIT)];
}

export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function addParentTerms(matches: readonly TermMatch[], termById: Map<string, Term>): TermMatch[] {
  const allMatches: TermMatch[] = [...matches];
  const addedIds: Set<string> = new Set(matches.map((match: TermMatch): string => match.termId));
  for (const termId of addedIds) {
    const parentIds: string[] = termById.get(termId)?.parentIds ?? [];
    for (const parentId of parentIds) {
      if (!termById.has(parentId) || addedIds.has(parentId)) {
        continue;
      }
      addedIds.add(parentId);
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
