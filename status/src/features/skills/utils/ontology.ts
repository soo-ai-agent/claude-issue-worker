import { parse } from "yaml";

import type { DetectRule } from "@/features/skills/types/detect-rule";
import { MatchReason } from "@/features/skills/types/match-reason";
import type { Ontology } from "@/features/skills/types/ontology";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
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

export function parseVocabulary(text: string): ParsedVocabulary {
  const problems: string[] = [];
  let root: unknown;
  try {
    root = parse(text);
  } catch (error) {
    return { vocabulary: { terms: [] }, problems: [`vocabulary.yml 을 YAML 로 읽지 못했어요: ${(error as Error).message}`] };
  }
  if (!isRecord(root) || !isRecord(root.terms)) {
    return { vocabulary: { terms: [] }, problems: ["vocabulary.yml 에 terms 가 용어 id 를 키로 둔 모양으로 있어야 해요."] };
  }
  const terms: Term[] = Object.entries(root.terms).flatMap(([id, value]: [string, unknown]): Term[] => {
    if (!TERM_ID_PATTERN.test(id)) {
      problems.push(`용어 id ${id} 는 소문자, 숫자, - 만 쓸 수 있어요.`);
      return [];
    }
    if (!isRecord(value) || typeof value.label !== "string" || value.label.trim() === "") {
      problems.push(`용어 ${id} 에 label 이 없어요.`);
      return [];
    }
    if (value.description !== undefined && typeof value.description !== "string") {
      problems.push(`용어 ${id} 의 description 은 글자여야 해요.`);
    }
    if (value.always !== undefined && typeof value.always !== "boolean") {
      problems.push(`용어 ${id} 의 always 는 true 나 false 여야 해요.`);
    }
    return [{
      id: id,
      label: value.label,
      description: typeof value.description === "string" ? value.description : "",
      isA: readStrings(value["is-a"], `용어 ${id} 의 is-a`, problems),
      aliases: readStrings(value.aliases, `용어 ${id} 의 aliases`, problems),
      always: value.always === true,
      detect: readDetectRule(value.detect, id, problems),
    }];
  });
  return { vocabulary: { terms: terms }, problems: problems };
}

export function readAppliesTo(skillMdText: string): string[] | null {
  const match: RegExpExecArray | null = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skillMdText);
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

function findCycles(byId: ReadonlyMap<string, Term>): string[][] {
  const cycles: string[][] = [];
  const seen: Set<string> = new Set();
  const done: Set<string> = new Set();
  const visit = (id: string, trail: string[]): void => {
    const cycleStart: number = trail.indexOf(id);
    if (cycleStart >= 0) {
      const cycle: string[] = trail.slice(cycleStart);
      const key: string = [...cycle].sort().join(",");
      if (!seen.has(key)) {
        seen.add(key);
        cycles.push([...cycle, id]);
      }
      return;
    }
    if (done.has(id)) {
      return;
    }
    for (const parent of byId.get(id)?.isA ?? []) {
      if (byId.has(parent)) {
        visit(parent, [...trail, id]);
      }
    }
    done.add(id);
  };
  byId.forEach((_: Term, id: string): void => visit(id, []));
  return cycles;
}

function findVocabularyProblems(terms: readonly Term[], byId: ReadonlyMap<string, Term>): string[] {
  const problems: string[] = [];
  for (const term of terms) {
    for (const parent of term.isA) {
      if (!byId.has(parent)) {
        problems.push(`용어 ${term.id} 의 is-a 에 용어집에 없는 ${parent} 가 있어요.`);
      }
    }
  }
  for (const cycle of findCycles(byId)) {
    problems.push(`is-a 가 돌아요: ${cycle.join(" → ")}`);
  }
  const owners: Map<string, string> = new Map(terms.map((term: Term): [string, string] => [term.id, term.id]));
  for (const term of terms) {
    for (const alias of term.aliases) {
      const owner: string | undefined = owners.get(alias);
      if (owner !== undefined && owner !== term.id) {
        problems.push(`용어 ${term.id} 의 alias ${alias} 가 용어 ${owner} 의 이름과 겹쳐요.`);
      } else {
        owners.set(alias, term.id);
      }
    }
  }
  return problems;
}

function findSkillProblems(skills: readonly SkillNode[], invalid: readonly string[], terms: readonly Term[], byId: ReadonlyMap<string, Term>): string[] {
  const problems: string[] = [...invalid];
  const aliasOwners: Map<string, string> = new Map(
    terms.flatMap((term: Term) => term.aliases.map((alias: string): [string, string] => [alias, term.id])),
  );
  for (const skill of skills) {
    for (const id of skill.appliesTo) {
      if (byId.has(id)) {
        continue;
      }
      const owner: string | undefined = aliasOwners.get(id);
      problems.push(owner === undefined
        ? `스킬 ${skill.group}/${skill.name} 의 applies-to 에 용어집에 없는 ${id} 가 있어요.`
        : `스킬 ${skill.group}/${skill.name} 의 applies-to 에 다른 이름 ${id} 를 썼어요. 본 이름 ${owner} 를 쓰세요.`);
    }
  }
  const orphanGroups: Map<string, string[]> = new Map();
  for (const skill of skills) {
    if (!skill.declared && skill.appliesTo.length === 0) {
      orphanGroups.set(skill.group, [...(orphanGroups.get(skill.group) ?? []), skill.name]);
    }
  }
  orphanGroups.forEach((names: string[], group: string): void => {
    problems.push(`그룹 ${group} 의 스킬 ${names.join(", ")} 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 ${group} 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.`);
  });
  return problems;
}

function findUnreadProblems(skills: readonly OntologySkill[]): string[] {
  const unread: number = skills.filter((skill: OntologySkill): boolean => skill.text === "").length;
  return unread === 0 ? [] : [`SKILL.md 본문을 읽지 못한 스킬이 ${unread}개 있어요. 이 스킬들은 그룹 이름으로만 분류해서 아래 결과가 틀릴 수 있어요.`];
}

function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function findEvidence(rule: DetectRule, signals: ProjectSignals): string[] | null {
  const evidence: string[] = [];
  if (rule.files.length > 0) {
    const found: string[] = signals.paths.filter((path: string): boolean => rule.files.includes(getFileName(path)));
    if (found.length === 0) {
      return null;
    }
    evidence.push(...found.slice(0, EVIDENCE_LIMIT));
  }
  if (rule.deps.length > 0) {
    const found: string[] = rule.deps.filter((dep: string): boolean => signals.dependencies.includes(dep) || signals.buildText.includes(dep));
    if (found.length === 0) {
      return null;
    }
    evidence.push(...found);
  }
  if (rule.ext.length > 0) {
    const found: string[] = signals.paths.filter((path: string): boolean => rule.ext.some((ext: string): boolean => path.endsWith(ext)));
    if (found.length === 0) {
      return null;
    }
    evidence.push(...found.slice(0, EVIDENCE_LIMIT));
  }
  return evidence.length > 0 ? evidence : null;
}

export function findProjectTerms(terms: readonly Term[], signals: ProjectSignals): TermMatch[] {
  const byId: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const matches: TermMatch[] = terms
    .filter((term: Term): boolean => term.always)
    .map((term: Term): TermMatch => ({ termId: term.id, reason: MatchReason.ALWAYS, via: null, evidence: [] }));
  const hasTerm = (id: string): boolean => matches.some((match: TermMatch): boolean => match.termId === id);
  for (const term of terms) {
    if (term.always) {
      continue;
    }
    const evidence: string[] | null = term.detect === null ? null : findEvidence(term.detect, signals);
    if (evidence !== null) {
      matches.push({ termId: term.id, reason: MatchReason.DETECTED, via: null, evidence: evidence });
    }
  }
  for (let index: number = 0; index < matches.length; index += 1) {
    for (const parent of byId.get(matches[index].termId)?.isA ?? []) {
      if (byId.has(parent) && !hasTerm(parent)) {
        matches.push({ termId: parent, reason: MatchReason.INHERITED, via: matches[index].termId, evidence: [] });
      }
    }
  }
  return matches;
}

// 검사 규칙은 스킬 저장소의 CI, README 「용어집」과 같아야 한다
export function buildOntology(vocabulary: Vocabulary | null, skills: readonly OntologySkill[], signals: ProjectSignals): Ontology {
  const terms: readonly Term[] = vocabulary?.terms ?? [];
  const byId: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const invalid: string[] = [];
  const nodes: SkillNode[] = skills.map((skill: OntologySkill): SkillNode => {
    let writtenTerms: string[] | null;
    try {
      writtenTerms = readAppliesTo(skill.text);
    } catch (error) {
      invalid.push(`스킬 ${skill.group}/${skill.name}: ${(error as Error).message}`);
      writtenTerms = [];
    }
    return {
      group: skill.group,
      name: skill.name,
      path: skill.path,
      description: skill.description,
      appliesTo: writtenTerms ?? (byId.has(skill.group) ? [skill.group] : []),
      declared: writtenTerms !== null,
    };
  });
  if (vocabulary === null) {
    return { vocabulary: null, skills: nodes, problems: [], recommendation: { projectTerms: [], skills: [], unclassified: [], groups: [] } };
  }
  const projectTerms: TermMatch[] = findProjectTerms(terms, signals);
  const projectIds: Set<string> = new Set(projectTerms.map((match: TermMatch): string => match.termId));
  const recommended: RecommendedSkill[] = nodes.flatMap((skill: SkillNode): RecommendedSkill[] => {
    const matchedTermIds: string[] = skill.appliesTo.filter((id: string): boolean => projectIds.has(id));
    return matchedTermIds.length > 0 ? [{ skill: skill, matchedTermIds: matchedTermIds }] : [];
  });
  return {
    vocabulary: vocabulary,
    skills: nodes,
    problems: [...findVocabularyProblems(terms, byId), ...findUnreadProblems(skills), ...findSkillProblems(nodes, invalid, terms, byId)],
    recommendation: {
      projectTerms: projectTerms,
      skills: recommended,
      unclassified: nodes.filter((skill: SkillNode): boolean => skill.appliesTo.length === 0),
      groups: [...new Set(recommended.map((item: RecommendedSkill): string => item.skill.group))].sort(),
    },
  };
}

export function buildOntologyFromInputs(inputs: OntologyInputs, skills: readonly OntologySkill[]): Ontology {
  const parsed: ParsedVocabulary | null = inputs.vocabularyText === null ? null : parseVocabulary(inputs.vocabularyText);
  const ontology: Ontology = buildOntology(parsed?.vocabulary ?? null, skills, inputs.signals);
  return { ...ontology, problems: [...new Set([...(parsed?.problems ?? []), ...ontology.problems])] };
}
