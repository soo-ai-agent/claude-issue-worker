// 모양 규칙은 스킬 저장소의 README 「용어집」과 같아야 한다
import { parse } from "yaml";

import type { DetectRule } from "@/features/skills/types/detect-rule";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { FRONTMATTER } from "@/utils/frontmatter";

export interface ParsedVocabulary {
  vocabulary: Vocabulary;
  problems: string[];
}

const TERM_ID_PATTERN: RegExp = /^[a-z0-9-]+$/;

export function parseVocabulary(text: string): ParsedVocabulary {
  let root: unknown;
  try {
    root = parse(text);
  } catch (error) {
    const problem: string = `vocabulary.yml 을 YAML 로 읽지 못했어요: ${(error as Error).message}`;
    return { vocabulary: { terms: [] }, problems: [problem] };
  }
  if (!isRecord(root) || !isRecord(root.terms)) {
    const problem: string = "vocabulary.yml 에 terms 가 용어 id 를 키로 둔 모양으로 있어야 해요.";
    return { vocabulary: { terms: [] }, problems: [problem] };
  }

  const terms: Term[] = [];
  const problems: string[] = [];
  for (const [id, value] of Object.entries(root.terms)) {
    const term: Term | null = readTerm(id, value, problems);
    if (term !== null) {
      terms.push(term);
    }
  }
  return { vocabulary: { terms }, problems };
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
    id,
    label: value.label,
    description: typeof value.description === "string" ? value.description : "",
    parentIds: readStrings(value["is-a"], `용어 ${id} 의 is-a`, problems),
    aliases: readStrings(value.aliases, `용어 ${id} 의 aliases`, problems),
    isAlways: value.always === true,
    detect: readDetectRule(value.detect, id, problems),
  };
}

function readDetectRule(value: unknown, id: string, problems: string[]): DetectRule | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRecord(value)) {
    problems.push(`용어 ${id} 의 detect 는 files, deps, ext 를 키로 둔 모양이어야 해요.`);
    return null;
  }
  const files: string[] = readStrings(value.files, `용어 ${id} 의 detect.files`, problems);
  const deps: string[] = readStrings(value.deps, `용어 ${id} 의 detect.deps`, problems);
  const ext: string[] = readStrings(value.ext, `용어 ${id} 의 detect.ext`, problems);
  const rule = {
    files: files.filter(isNotEmpty),
    deps: deps.filter(isNotEmpty),
    ext: ext.filter(isNotEmpty),
  };
  const ruleCount: number = rule.files.length + rule.deps.length + rule.ext.length;
  return ruleCount === 0 ? null : rule;
}

// 빈 글자는 모든 경로와 빌드 글에 맞아 버리므로 뺀다
function isNotEmpty(text: string): boolean {
  return text !== "";
}

function readStrings(value: unknown, where: string, problems: string[]): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!isStringList(value)) {
    problems.push(`${where} 는 글자 목록이어야 해요.`);
    return [];
  }
  return value;
}

export function readAppliesTo(skillMdText: string): string[] | null {
  const frontmatter: RegExpExecArray | null = FRONTMATTER.exec(skillMdText);
  if (frontmatter === null) {
    return null;
  }
  let head: unknown;
  try {
    head = parse(frontmatter[1] ?? "");
  } catch (error) {
    throw new Error(`앞머리를 YAML 로 읽지 못했어요: ${(error as Error).message}`);
  }
  const value: unknown = isRecord(head) ? head["applies-to"] : undefined;
  if (value === undefined || value === null) {
    return null;
  }
  if (!isStringList(value)) {
    throw new Error("applies-to 는 [용어 id, ...] 글자 목록으로 적어요.");
  }
  return value.length === 0 ? null : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item): item is string => typeof item === "string");
}
