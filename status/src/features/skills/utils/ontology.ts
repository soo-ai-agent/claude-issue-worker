// 용어집으로 스킬을 분류하고, 작업 저장소의 파일과 의존성을 보고 맞는 스킬을 추천한다
import {
  findAliasProblems,
  findAppliesToProblems,
  findGroupProblems,
  findParentProblems,
  findUnreadProblems,
} from "@/features/skills/utils/ontology-problems";
import { parseVocabulary, readAppliesTo } from "@/features/skills/utils/vocabulary";
import {
  type DetectRule,
  MatchReason,
  type OntologyInputs,
  type ProjectSignals,
  type Recommendation,
  type RecommendedSkill,
  type SharedSkill,
  type SkillNode,
  type Term,
  type TermMatch,
  type Vocabulary,
} from "@/features/skills/types";

interface Ontology {
  // 스킬 저장소에 용어집이 없으면 null 이다
  vocabulary: Vocabulary | null;
  skills: SkillNode[];
  problems: string[];
  recommendation: Recommendation;
}

// 까닭 하나에 보여 줄 파일 수
const EVIDENCE_LIMIT = 3;

export function buildOntologyFromInputs(inputs: OntologyInputs, skills: SharedSkill[]): Ontology {
  if (inputs.vocabularyText === null) {
    return buildOntology(null, skills, inputs.signals);
  }
  const { vocabulary, problems } = parseVocabulary(inputs.vocabularyText);
  const ontology = buildOntology(vocabulary, skills, inputs.signals);
  const allProblems = new Set([...problems, ...ontology.problems]);
  return { ...ontology, problems: [...allProblems] };
}

export function buildOntology(
  vocabulary: Vocabulary | null,
  skills: SharedSkill[],
  signals: ProjectSignals,
): Ontology {
  const terms = vocabulary === null ? [] : vocabulary.terms;
  const termById = new Map(terms.map((term) => [term.id, term]));
  const readProblems: string[] = [];
  const nodes = skills.map((skill) => makeSkillNode(skill, termById, readProblems));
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
    problems: [
      ...findParentProblems(terms),
      ...findAliasProblems(terms),
      ...findUnreadProblems(skills),
      ...readProblems,
      ...findAppliesToProblems(nodes, terms),
      ...findGroupProblems(nodes),
    ],
    recommendation: makeRecommendation(nodes, findProjectTerms(terms, termById, signals)),
  };
}

// 스킬마다 어느 용어에 맞는지 정한다. 머리말에 적은 용어를 쓰고, 적지 않았으면 같은 이름의 그룹 용어를 쓴다
function makeSkillNode(
  skill: SharedSkill,
  termById: Map<string, Term>,
  problems: string[],
): SkillNode {
  const { group, name, path, description } = skill;
  let writtenIds: string[] | null;
  try {
    writtenIds = readAppliesTo(skill.text);
  } catch (error) {
    // 잘못 적은 스킬을 그룹 용어로 대신하면 틀린 것이 가려지므로, 맞는 용어가 없는 것으로 둔다
    problems.push(`스킬 ${group}/${name}: ${(error as Error).message}`);
    writtenIds = [];
  }
  const groupIds = termById.has(group) ? [group] : [];
  return {
    group,
    name,
    path,
    description,
    appliesTo: writtenIds ?? groupIds,
    hasAppliesTo: writtenIds !== null,
  };
}

// 작업 저장소에 맞는 용어를 찾는다. 늘 붙는 용어, 파일이나 의존성에서 찾은 용어, 그 상위 용어 차례다
function findProjectTerms(
  terms: Term[],
  termById: Map<string, Term>,
  signals: ProjectSignals,
): TermMatch[] {
  const always: TermMatch[] = [];
  const detected: TermMatch[] = [];
  for (const term of terms) {
    if (term.isAlways) {
      always.push({ termId: term.id, reason: MatchReason.ALWAYS, viaTermId: null, evidence: [] });
      continue;
    }
    const evidence = term.detect === null ? null : findEvidence(term.detect, signals);
    if (evidence !== null) {
      detected.push({ termId: term.id, reason: MatchReason.DETECTED, viaTermId: null, evidence });
    }
  }
  return addParentTerms([...always, ...detected], termById);
}

// 용어의 찾는 규칙이 이 저장소에 맞으면 근거를 돌려준다. 규칙에 적은 종류(files, deps, ext)가 모두 하나씩은 맞아야 하고, 아니면 null 이다
function findEvidence(rule: DetectRule, signals: ProjectSignals): string[] | null {
  const files = signals.paths.filter((path) => rule.files.includes(getFileName(path)));
  if (rule.files.length > 0 && files.length === 0) {
    return null;
  }
  const deps = rule.deps.filter(
    (name) => signals.dependencies.includes(name) || signals.buildText.includes(name),
  );
  if (rule.deps.length > 0 && deps.length === 0) {
    return null;
  }
  const extFiles = signals.paths.filter((path) => rule.ext.some((ext) => path.endsWith(ext)));
  if (rule.ext.length > 0 && extFiles.length === 0) {
    return null;
  }
  return [...files.slice(0, EVIDENCE_LIMIT), ...deps, ...extFiles.slice(0, EVIDENCE_LIMIT)];
}

export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

// 찾은 용어의 상위 용어와 그 위의 용어까지 모두 더한다
function addParentTerms(matches: TermMatch[], termById: Map<string, Term>): TermMatch[] {
  const allMatches = [...matches];
  const addedIds = new Set(matches.map((match) => match.termId));
  // 뒤에 더한 상위 용어도 이 반복이 이어서 돌아 그 위까지 올라간다
  for (const { termId } of allMatches) {
    const parentIds = termById.get(termId)?.parentIds ?? [];
    for (const parentId of parentIds) {
      if (!termById.has(parentId) || addedIds.has(parentId)) {
        continue;
      }
      addedIds.add(parentId);
      allMatches.push({
        termId: parentId,
        reason: MatchReason.INHERITED,
        viaTermId: termId,
        evidence: [],
      });
    }
  }
  return allMatches;
}

function makeRecommendation(skills: SkillNode[], projectTerms: TermMatch[]): Recommendation {
  const projectTermIds = projectTerms.map((match) => match.termId);
  const recommended: RecommendedSkill[] = [];
  for (const skill of skills) {
    const matchedTermIds = skill.appliesTo.filter((id) => projectTermIds.includes(id));
    if (matchedTermIds.length > 0) {
      recommended.push({ skill, matchedTermIds });
    }
  }
  const groups = new Set(recommended.map((item) => item.skill.group));
  return {
    projectTerms,
    skills: recommended,
    unclassified: skills.filter((skill) => skill.appliesTo.length === 0),
    groups: [...groups].sort(),
  };
}
