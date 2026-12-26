import { parse } from "yaml";

import type { DetectRule } from "@/features/skills/types/detect-rule";
import { MatchReason } from "@/features/skills/types/match-reason";
import type { Ontology } from "@/features/skills/types/ontology";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";

export interface ParsedVocabulary {
  readonly vocabulary: Vocabulary;
  readonly problems: readonly string[];
}

export interface OntologySkill {
  readonly group: string;
  readonly name: string;
  readonly path: string;
  readonly description: string;
  readonly text: string;
}

const TERM_ID_PATTERN: RegExp = /^[a-z0-9-]+$/;
const DETECT_KEYS: readonly (keyof DetectRule)[] = ["files", "deps", "ext"];
const EVIDENCE_LIMIT: number = 3;
const FRONTMATTER: RegExp = /^---\r?\n([\s\S]*?)\r?\n---/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStrings(value: unknown, where: string, problems: string[]): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value) || !value.every((item: unknown): boolean => typeof item === "string")) {
    problems.push(`${where} 는 글자 목록이어야 해요.`);
    return [];
  }
  return value;
}

function readDetectRule(value: unknown, id: string, problems: string[]): DetectRule | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRecord(value)) {
    problems.push(`용어 ${id} 의 detect 는 files, deps, ext 를 키로 둔 모양이어야 해요.`);
    return null;
  }
  // 빈 글자는 모든 경로와 빌드 글에 맞아 버리므로 뺀다
  const readNonEmpty = (key: keyof DetectRule): string[] => (
    readStrings(value[key], `용어 ${id} 의 detect.${key}`, problems).filter((item: string): boolean => item !== "")
  );
  const rule: DetectRule = { files: readNonEmpty("files"), deps: readNonEmpty("deps"), ext: readNonEmpty("ext") };
  return DETECT_KEYS.some((key: keyof DetectRule): boolean => rule[key].length > 0) ? rule : null;
}

function readTerm(id: string, value: unknown, problems: string[]): Term | null {
  if (!TERM_ID_PATTERN.test(id)) {
    problems.push(`용어 id ${id} 는 소문자, 숫자, - 만 쓸 수 있어요.`);
    return null;
  }
  if (!isRecord(value) || typeof value.label !== "string" || value.label.trim() === "") {
    problems.push(`용어 ${id} 에 label 이 없어요.`);
    return null;
  }
  if (value.description !== undefined && typeof value.description !== "string") {
    problems.push(`용어 ${id} 의 description 은 글자여야 해요.`);
  }
  if (value.always !== undefined && typeof value.always !== "boolean") {
    problems.push(`용어 ${id} 의 always 는 true 나 false 여야 해요.`);
  }
  return {
    id: id,
    label: value.label,
    description: typeof value.description === "string" ? value.description : "",
    parentIds: readStrings(value["is-a"], `용어 ${id} 의 is-a`, problems),
    aliases: readStrings(value.aliases, `용어 ${id} 의 aliases`, problems),
    isAlways: value.always === true,
    detect: readDetectRule(value.detect, id, problems),
  };
}

export function parseVocabulary(text: string): ParsedVocabulary {
  let root: unknown;
  try {
    root = parse(text);
  } catch (error) {
    return { vocabulary: { terms: [] }, problems: [`vocabulary.yml 을 YAML 로 읽지 못했어요: ${(error as Error).message}`] };
  }
  if (!isRecord(root) || !isRecord(root.terms)) {
    return { vocabulary: { terms: [] }, problems: ["vocabulary.yml 에 terms 가 용어 id 를 키로 둔 모양으로 있어야 해요."] };
  }
  const problems: string[] = [];
  const terms: Term[] = Object.entries(root.terms).flatMap(([id, value]: [string, unknown]): Term | [] => readTerm(id, value, problems) ?? []);
  return { vocabulary: { terms: terms }, problems: problems };
}

export function readAppliesTo(skillMdText: string): string[] | null {
  const match: RegExpExecArray | null = FRONTMATTER.exec(skillMdText);
  if (match === null) {
    return null;
  }
  let head: unknown;
  try {
    head = parse(match[1]);
  } catch (error) {
    throw new Error(`앞머리를 YAML 로 읽지 못했어요: ${(error as Error).message}`);
  }
  const value: unknown = isRecord(head) ? head["applies-to"] : undefined;
  if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
    return null;
  }
  if (!Array.isArray(value) || !value.every((item: unknown): boolean => typeof item === "string")) {
    throw new Error("applies-to 는 [용어 id, ...] 글자 목록으로 적어요.");
  }
  return value;
}

function findCycles(termById: ReadonlyMap<string, Term>): string[][] {
  const cycles: string[][] = [];
  const foundCycleKeys: Set<string> = new Set();
  const doneIds: Set<string> = new Set();
  function visit(id: string, trail: readonly string[]): void {
    const cycleStart: number = trail.indexOf(id);
    if (cycleStart >= 0) {
      const cycle: string[] = trail.slice(cycleStart);
      const cycleKey: string = cycle.toSorted().join(",");
      if (!foundCycleKeys.has(cycleKey)) {
        foundCycleKeys.add(cycleKey);
        cycles.push([...cycle, id]);
      }
      return;
    }
    if (doneIds.has(id)) {
      return;
    }
    for (const parentId of termById.get(id)?.parentIds ?? []) {
      if (termById.has(parentId)) {
        visit(parentId, [...trail, id]);
      }
    }
    doneIds.add(id);
  }
  for (const id of termById.keys()) {
    visit(id, []);
  }
  return cycles;
}

function findParentProblems(terms: readonly Term[], termById: ReadonlyMap<string, Term>): string[] {
  const missing: string[] = terms.flatMap((term: Term): string[] => term.parentIds
    .filter((parentId: string): boolean => !termById.has(parentId))
    .map((parentId: string): string => `용어 ${term.id} 의 is-a 에 용어집에 없는 ${parentId} 가 있어요.`));
  const cycles: string[] = findCycles(termById).map((cycle: string[]): string => `is-a 가 돌아요: ${cycle.join(" → ")}`);
  return [...missing, ...cycles];
}

function findAliasProblems(terms: readonly Term[]): string[] {
  const problems: string[] = [];
  const termIdByName: Map<string, string> = new Map(terms.map((term: Term): [string, string] => [term.id, term.id]));
  for (const term of terms) {
    for (const alias of term.aliases) {
      const ownerId: string = termIdByName.get(alias) ?? term.id;
      if (ownerId !== term.id) {
        problems.push(`용어 ${term.id} 의 alias ${alias} 가 용어 ${ownerId} 의 이름과 겹쳐요.`);
      } else {
        termIdByName.set(alias, term.id);
      }
    }
  }
  return problems;
}

function findAppliesToProblems(skills: readonly SkillNode[], terms: readonly Term[], termById: ReadonlyMap<string, Term>): string[] {
  const termIdByAlias: Map<string, string> = new Map(
    terms.flatMap((term: Term): [string, string][] => term.aliases.map((alias: string): [string, string] => [alias, term.id])),
  );
  return skills.flatMap((skill: SkillNode): string[] => skill.appliesTo
    .filter((id: string): boolean => !termById.has(id))
    .map((id: string): string => {
      const where: string = `스킬 ${skill.group}/${skill.name} 의 applies-to 에`;
      const termId: string | undefined = termIdByAlias.get(id);
      return termId === undefined
        ? `${where} 용어집에 없는 ${id} 가 있어요.`
        : `${where} 다른 이름 ${id} 를 썼어요. 본 이름 ${termId} 를 쓰세요.`;
    }));
}

function findGroupProblems(skills: readonly SkillNode[]): string[] {
  const namesByGroup: Map<string, string[]> = new Map();
  for (const skill of skills) {
    if (!skill.hasAppliesTo && skill.appliesTo.length === 0) {
      namesByGroup.set(skill.group, [...(namesByGroup.get(skill.group) ?? []), skill.name]);
    }
  }
  return [...namesByGroup].map(([group, names]: [string, string[]]): string => (
    `그룹 ${group} 의 스킬 ${names.join(", ")} 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 ${group} 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.`
  ));
}

function findUnreadProblems(skills: readonly OntologySkill[]): string[] {
  const unreadCount: number = skills.filter((skill: OntologySkill): boolean => skill.text === "").length;
  if (unreadCount === 0) {
    return [];
  }
  return [`SKILL.md 본문을 읽지 못한 스킬이 ${unreadCount}개 있어요. 이 스킬들은 그룹 이름으로만 분류해서 아래 결과가 틀릴 수 있어요.`];
}

function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function findEvidence(rule: DetectRule, signals: ProjectSignals): string[] | null {
  const foundByKey: string[][] = [];
  if (rule.files.length > 0) {
    const paths: string[] = signals.paths.filter((path: string): boolean => rule.files.includes(getFileName(path)));
    foundByKey.push(paths.slice(0, EVIDENCE_LIMIT));
  }
  if (rule.deps.length > 0) {
    foundByKey.push(rule.deps.filter((name: string): boolean => signals.dependencies.includes(name) || signals.buildText.includes(name)));
  }
  if (rule.ext.length > 0) {
    const paths: string[] = signals.paths.filter((path: string): boolean => rule.ext.some((ending: string): boolean => path.endsWith(ending)));
    foundByKey.push(paths.slice(0, EVIDENCE_LIMIT));
  }
  const isMatched: boolean = foundByKey.length > 0 && foundByKey.every((found: string[]): boolean => found.length > 0);
  return isMatched ? foundByKey.flat() : null;
}

function addInheritedTerms(matches: readonly TermMatch[], termById: ReadonlyMap<string, Term>): TermMatch[] {
  const allMatches: TermMatch[] = [...matches];
  const matchedIds: Set<string> = new Set(matches.map((match: TermMatch): string => match.termId));
  for (let index: number = 0; index < allMatches.length; index += 1) {
    const { termId } = allMatches[index];
    for (const parentId of termById.get(termId)?.parentIds ?? []) {
      if (termById.has(parentId) && !matchedIds.has(parentId)) {
        matchedIds.add(parentId);
        allMatches.push({ termId: parentId, reason: MatchReason.INHERITED, viaTermId: termId, evidence: [] });
      }
    }
  }
  return allMatches;
}

function findProjectTerms(terms: readonly Term[], termById: ReadonlyMap<string, Term>, signals: ProjectSignals): TermMatch[] {
  const always: TermMatch[] = terms
    .filter((term: Term): boolean => term.isAlways)
    .map((term: Term): TermMatch => ({ termId: term.id, reason: MatchReason.ALWAYS, viaTermId: null, evidence: [] }));
  const detected: TermMatch[] = terms.flatMap((term: Term): TermMatch[] => {
    const evidence: string[] | null = term.isAlways || term.detect === null ? null : findEvidence(term.detect, signals);
    return evidence === null ? [] : [{ termId: term.id, reason: MatchReason.DETECTED, viaTermId: null, evidence: evidence }];
  });
  return addInheritedTerms([...always, ...detected], termById);
}

function makeSkillNode(skill: OntologySkill, termById: ReadonlyMap<string, Term>, problems: string[]): SkillNode {
  let writtenIds: string[] | null;
  try {
    writtenIds = readAppliesTo(skill.text);
  } catch (error) {
    problems.push(`스킬 ${skill.group}/${skill.name}: ${(error as Error).message}`);
    writtenIds = [];
  }
  const groupIds: string[] = termById.has(skill.group) ? [skill.group] : [];
  return {
    group: skill.group,
    name: skill.name,
    path: skill.path,
    description: skill.description,
    appliesTo: writtenIds ?? groupIds,
    hasAppliesTo: writtenIds !== null,
  };
}

function makeRecommendation(skills: readonly SkillNode[], projectTerms: readonly TermMatch[]): Recommendation {
  const projectTermIds: Set<string> = new Set(projectTerms.map((match: TermMatch): string => match.termId));
  const recommended: RecommendedSkill[] = skills.flatMap((skill: SkillNode): RecommendedSkill[] => {
    const matchedTermIds: string[] = skill.appliesTo.filter((id: string): boolean => projectTermIds.has(id));
    return matchedTermIds.length > 0 ? [{ skill: skill, matchedTermIds: matchedTermIds }] : [];
  });
  return {
    projectTerms: projectTerms,
    skills: recommended,
    unclassified: skills.filter((skill: SkillNode): boolean => skill.appliesTo.length === 0),
    groups: [...new Set(recommended.map((item: RecommendedSkill): string => item.skill.group))].sort(),
  };
}

// 검사 규칙은 스킬 저장소의 CI, README 「용어집」과 같아야 한다
export function buildOntology(vocabulary: Vocabulary | null, skills: readonly OntologySkill[], signals: ProjectSignals): Ontology {
  const terms: readonly Term[] = vocabulary?.terms ?? [];
  const termById: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const unreadableAppliesTo: string[] = [];
  const nodes: SkillNode[] = skills.map((skill: OntologySkill): SkillNode => makeSkillNode(skill, termById, unreadableAppliesTo));
  if (vocabulary === null) {
    return { vocabulary: null, skills: nodes, problems: [], recommendation: { projectTerms: [], skills: [], unclassified: [], groups: [] } };
  }
  return {
    vocabulary: vocabulary,
    skills: nodes,
    problems: [
      ...findParentProblems(terms, termById),
      ...findAliasProblems(terms),
      ...findUnreadProblems(skills),
      ...unreadableAppliesTo,
      ...findAppliesToProblems(nodes, terms, termById),
      ...findGroupProblems(nodes),
    ],
    recommendation: makeRecommendation(nodes, findProjectTerms(terms, termById, signals)),
  };
}

export function buildOntologyFromInputs(inputs: OntologyInputs, skills: readonly OntologySkill[]): Ontology {
  const parsed: ParsedVocabulary | null = inputs.vocabularyText === null ? null : parseVocabulary(inputs.vocabularyText);
  const ontology: Ontology = buildOntology(parsed?.vocabulary ?? null, skills, inputs.signals);
  return { ...ontology, problems: [...new Set([...(parsed?.problems ?? []), ...ontology.problems])] };
}
