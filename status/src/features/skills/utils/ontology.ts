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

/** 용어집을 읽은 결과입니다. 모양이 틀린 값은 버리고 problems 로 알려요. */
export interface ParsedVocabulary {
  readonly vocabulary: Vocabulary;
  readonly problems: readonly string[];
}

/** 분류에 쓰는 스킬 하나입니다. text 는 SKILL.md 본문이에요. */
export interface OntologySkill {
  readonly group: string;
  readonly name: string;
  readonly path: string;
  readonly description: string;
  readonly text: string;
}

const TERM_ID_PATTERN: RegExp = /^[a-z0-9-]+$/;
const DETECT_KEYS: readonly (keyof DetectRule)[] = ["files", "deps", "ext"];
// 화면에 근거로 보여 줄 파일 경로 수
const EVIDENCE_LIMIT: number = 3;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 글자 목록만 받는다. 키가 없으면 빈 목록이고, 모양이 틀리면 알리고 버린다
function stringsOf(value: unknown, where: string, problems: string[]): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value) || !value.every((item: unknown): boolean => typeof item === "string")) {
    problems.push(`${where} 는 글자 목록이어야 해요.`);
    return [];
  }
  return value;
}

function detectOf(value: unknown, id: string, problems: string[]): DetectRule | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRecord(value)) {
    problems.push(`용어 ${id} 의 detect 는 files, deps, ext 를 키로 둔 모양이어야 해요.`);
    return null;
  }
  // 빈 글자는 모든 경로와 빌드 글에 맞아 버리므로 뺀다
  const nonEmpty = (key: keyof DetectRule): string[] => (
    stringsOf(value[key], `용어 ${id} 의 detect.${key}`, problems).filter((item: string): boolean => item !== "")
  );
  const rule: DetectRule = { files: nonEmpty("files"), deps: nonEmpty("deps"), ext: nonEmpty("ext") };
  // 조건이 하나도 없으면 사람이 고르는 용어로 본다
  return DETECT_KEYS.some((key: keyof DetectRule): boolean => rule[key].length > 0) ? rule : null;
}

/**
 * vocabulary.yml 을 읽습니다. 남이 올린 파일이라 모양이 틀린 용어나 값은 버리고 problems 로 알려요.
 *
 * @param text - vocabulary.yml 글.
 */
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
      isA: stringsOf(value["is-a"], `용어 ${id} 의 is-a`, problems),
      aliases: stringsOf(value.aliases, `용어 ${id} 의 aliases`, problems),
      always: value.always === true,
      detect: detectOf(value.detect, id, problems),
    }];
  });
  return { vocabulary: { terms: terms }, problems: problems };
}

/**
 * SKILL.md 머리말의 applies-to 입니다. 없거나 비었으면 null 이에요(그룹 이름으로 대신함).
 * 머리말을 YAML 로 못 읽거나 글자 목록이 아니면 Error 를 던져요. 스킬 저장소 검사와 같은 판정이에요.
 *
 * @param skillMdText - SKILL.md 본문.
 */
export function appliesToOf(skillMdText: string): string[] | null {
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

// is-a 를 따라가다 같은 용어로 돌아오는 고리. 같은 고리는 한 번만 알린다
function cyclesOf(byId: ReadonlyMap<string, Term>): string[][] {
  const cycles: string[][] = [];
  const seen: Set<string> = new Set();
  const done: Set<string> = new Set();
  const visit = (id: string, trail: string[]): void => {
    const at: number = trail.indexOf(id);
    if (at >= 0) {
      const cycle: string[] = trail.slice(at);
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

function vocabularyProblems(terms: readonly Term[], byId: ReadonlyMap<string, Term>): string[] {
  const problems: string[] = [];
  for (const term of terms) {
    for (const parent of term.isA) {
      if (!byId.has(parent)) {
        problems.push(`용어 ${term.id} 의 is-a 에 용어집에 없는 ${parent} 가 있어요.`);
      }
    }
  }
  for (const cycle of cyclesOf(byId)) {
    problems.push(`is-a 가 돌아요: ${cycle.join(" → ")}`);
  }
  // 이름(id, alias)마다 처음 쓴 용어를 적어 두고, 다른 용어가 또 쓰면 알린다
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

function skillProblems(skills: readonly SkillNode[], invalid: readonly string[], terms: readonly Term[], byId: ReadonlyMap<string, Term>): string[] {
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
    // applies-to 를 잘못 적은 스킬은 위에서 따로 알렸다
    if (!skill.declared && skill.appliesTo.length === 0) {
      orphanGroups.set(skill.group, [...(orphanGroups.get(skill.group) ?? []), skill.name]);
    }
  }
  orphanGroups.forEach((names: string[], group: string): void => {
    problems.push(`그룹 ${group} 의 스킬 ${names.join(", ")} 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 ${group} 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.`);
  });
  return problems;
}

// 본문을 못 읽은 스킬(GraphQL 이 막힘)은 applies-to 를 모르니 분류가 틀릴 수 있다고 알린다
function unreadProblems(skills: readonly OntologySkill[]): string[] {
  const unread: number = skills.filter((skill: OntologySkill): boolean => skill.text === "").length;
  return unread === 0 ? [] : [`SKILL.md 본문을 읽지 못한 스킬이 ${unread}개 있어요. 이 스킬들은 그룹 이름으로만 분류해서 아래 결과가 틀릴 수 있어요.`];
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * detect 가 프로젝트에 맞는지 봅니다. 채운 키끼리는 모두 맞아야 하고, 목록 안은 하나만 맞으면 돼요.
 *
 * @returns 맞으면 근거(파일 경로, 의존성 이름), 안 맞으면 null.
 */
export function detectEvidence(rule: DetectRule, signals: ProjectSignals): string[] | null {
  const evidence: string[] = [];
  if (rule.files.length > 0) {
    const found: string[] = signals.paths.filter((path: string): boolean => rule.files.includes(baseName(path)));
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

/** always 용어와 맞은 용어, 그 상위(is-a 닫힘)입니다. 순환이 있어도 한 번씩만 거쳐요. */
export function projectTermsOf(terms: readonly Term[], signals: ProjectSignals): TermMatch[] {
  const byId: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  // ALWAYS 를 먼저 모으고 DETECTED, INHERITED 순서로 붙인다
  const matches: TermMatch[] = terms
    .filter((term: Term): boolean => term.always)
    .map((term: Term): TermMatch => ({ termId: term.id, reason: MatchReason.ALWAYS, via: null, evidence: [] }));
  const has = (id: string): boolean => matches.some((match: TermMatch): boolean => match.termId === id);
  for (const term of terms) {
    if (term.always) {
      continue;
    }
    const evidence: string[] | null = term.detect === null ? null : detectEvidence(term.detect, signals);
    if (evidence !== null) {
      matches.push({ termId: term.id, reason: MatchReason.DETECTED, via: null, evidence: evidence });
    }
  }
  // matches 가 늘어나는 동안 뒤에 붙은 것까지 차례로 상위를 붙인다
  for (let index: number = 0; index < matches.length; index += 1) {
    for (const parent of byId.get(matches[index].termId)?.isA ?? []) {
      if (byId.has(parent) && !has(parent)) {
        matches.push({ termId: parent, reason: MatchReason.INHERITED, via: matches[index].termId, evidence: [] });
      }
    }
  }
  return matches;
}

/**
 * 용어집과 스킬로 분류 그래프, 검사 결과, 추천을 만듭니다. 검사 규칙은 스킬 저장소 CI 와 같아요.
 *
 * @param vocabulary - 용어집. 스킬 저장소에 없으면 null 이고, 그러면 추천과 검사는 비워요.
 * @param skills - 스킬 저장소의 스킬과 SKILL.md 본문.
 * @param signals - 작업 저장소에서 읽은 근거.
 */
export function buildOntology(vocabulary: Vocabulary | null, skills: readonly OntologySkill[], signals: ProjectSignals): Ontology {
  const terms: readonly Term[] = vocabulary?.terms ?? [];
  const byId: Map<string, Term> = new Map(terms.map((term: Term): [string, Term] => [term.id, term]));
  const invalid: string[] = [];
  const nodes: SkillNode[] = skills.map((skill: OntologySkill): SkillNode => {
    let declared: string[] | null;
    try {
      declared = appliesToOf(skill.text);
    } catch (error) {
      // 잘못 적은 applies-to 는 그룹 이름으로 대신하지 않고 알린다(적은 것으로 보되 용어는 없음)
      invalid.push(`스킬 ${skill.group}/${skill.name}: ${(error as Error).message}`);
      declared = [];
    }
    return {
      group: skill.group,
      name: skill.name,
      path: skill.path,
      description: skill.description,
      // 스킬에 적지 않았으면 그룹 이름이 용어일 때 그 용어로 대신한다
      appliesTo: declared ?? (byId.has(skill.group) ? [skill.group] : []),
      declared: declared !== null,
    };
  });
  if (vocabulary === null) {
    return { vocabulary: null, skills: nodes, problems: [], recommendation: { projectTerms: [], skills: [], unclassified: [], groups: [] } };
  }
  const projectTerms: TermMatch[] = projectTermsOf(terms, signals);
  const projectIds: Set<string> = new Set(projectTerms.map((match: TermMatch): string => match.termId));
  const recommended: RecommendedSkill[] = nodes.flatMap((skill: SkillNode): RecommendedSkill[] => {
    const hit: string[] = skill.appliesTo.filter((id: string): boolean => projectIds.has(id));
    return hit.length > 0 ? [{ skill: skill, terms: hit }] : [];
  });
  return {
    vocabulary: vocabulary,
    skills: nodes,
    problems: [...vocabularyProblems(terms, byId), ...unreadProblems(skills), ...skillProblems(nodes, invalid, terms, byId)],
    recommendation: {
      projectTerms: projectTerms,
      skills: recommended,
      unclassified: nodes.filter((skill: SkillNode): boolean => skill.appliesTo.length === 0),
      groups: [...new Set(recommended.map((item: RecommendedSkill): string => item.skill.group))].sort(),
    },
  };
}

/**
 * 읽은 재료(용어집 글, 작업 저장소의 근거)와 스킬로 분류와 추천을 만듭니다. 용어집이 없으면 vocabulary 는 null 이에요.
 * 용어집을 읽다 찾은 문제와 스킬이 어긋난 문제를 함께 알리되, 같은 문제는 한 번만 남깁니다.
 */
export function ontologyOf(inputs: OntologyInputs, skills: readonly OntologySkill[]): Ontology {
  const parsed: ParsedVocabulary | null = inputs.vocabularyText === null ? null : parseVocabulary(inputs.vocabularyText);
  const ontology: Ontology = buildOntology(parsed?.vocabulary ?? null, skills, inputs.signals);
  return { ...ontology, problems: [...new Set([...(parsed?.problems ?? []), ...ontology.problems])] };
}
