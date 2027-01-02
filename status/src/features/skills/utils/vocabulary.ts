// 모양 규칙은 스킬 저장소의 README 「용어집」과 같아야 한다
import { parse } from "yaml";

import type { DetectRule, Term, Vocabulary } from "@/features/skills/types";
import { FRONTMATTER } from "@/utils/frontmatter";

export interface ParsedVocabulary {
  vocabulary: Vocabulary;
  problems: string[];
}

const TERM_ID_PATTERN: RegExp = /^[a-z0-9-]+$/;

export function parseVocabulary(text: string): ParsedVocabulary {
  const root: ParsedYaml = parseYaml(text);
  if (root.problem !== "") {
    return { vocabulary: { terms: [] }, problems: [`vocabulary.yml 을 ${root.problem}`] };
  }
  if (!isRecord(root.value) || !isRecord(root.value.terms)) {
    const problem: string = "vocabulary.yml 에 terms 가 용어 id 를 키로 둔 모양으로 있어야 해요.";
    return { vocabulary: { terms: [] }, problems: [problem] };
  }

  const terms: Term[] = [];
  const problems: string[] = [];
  for (const [id, value] of Object.entries(root.value.terms)) {
    if (!TERM_ID_PATTERN.test(id)) {
      problems.push(`용어 id ${id} 는 소문자, 숫자, - 만 쓸 수 있어요.`);
    } else if (!isRecord(value) || typeof value.label !== "string" || value.label.trim() === "") {
      problems.push(`용어 ${id} 에 label 이 없어요.`);
    } else {
      terms.push(readTerm(id, value.label, value, problems));
    }
  }
  return { vocabulary: { terms }, problems };
}

interface ParsedYaml {
  value: unknown;
  problem: string;
}

function parseYaml(text: string): ParsedYaml {
  try {
    return { value: parse(text), problem: "" };
  } catch (error) {
    const reason: string = error instanceof Error ? error.message : String(error);
    return { value: null, problem: `YAML 로 읽지 못했어요: ${reason}` };
  }
}

function readTerm(id: string, label: string, value: Record<string, unknown>, problems: string[]): Term {
  if (value.description !== undefined && typeof value.description !== "string") {
    problems.push(`용어 ${id} 의 description 은 글자여야 해요.`);
  }
  if (value.always !== undefined && typeof value.always !== "boolean") {
    problems.push(`용어 ${id} 의 always 는 true 나 false 여야 해요.`);
  }
  return {
    id,
    label,
    description: typeof value.description === "string" ? value.description : "",
    parentIds: readStrings(value["is-a"], `용어 ${id} 의 is-a`, problems),
    aliases: readStrings(value.aliases, `용어 ${id} 의 aliases`, problems),
    isAlways: value.always === true,
    detect: readDetectRule(value.detect ?? {}, id, problems),
  };
}

function readDetectRule(value: unknown, id: string, problems: string[]): DetectRule {
  if (!isRecord(value)) {
    problems.push(`용어 ${id} 의 detect 는 files, deps, ext 를 키로 둔 모양이어야 해요.`);
    return { files: [], deps: [], ext: [] };
  }
  const files: string[] = readStrings(value.files, `용어 ${id} 의 detect.files`, problems);
  const deps: string[] = readStrings(value.deps, `용어 ${id} 의 detect.deps`, problems);
  const ext: string[] = readStrings(value.ext, `용어 ${id} 의 detect.ext`, problems);
  return { files: files.filter(isNotEmpty), deps: deps.filter(isNotEmpty), ext: ext.filter(isNotEmpty) };
}

// 빈 글자는 모든 경로와 빌드 글에 맞아 버리므로 뺀다
function isNotEmpty(text: string): boolean {
  return text !== "";
}

function readStrings(value: unknown, where: string, problems: string[]): string[] {
  const list: unknown = value ?? [];
  if (!isStringList(list)) {
    problems.push(`${where} 는 글자 목록이어야 해요.`);
    return [];
  }
  return list;
}

export interface AppliesTo {
  termIds: string[];
  problem: string;
}

export function readAppliesTo(skillMdText: string): AppliesTo {
  const match: RegExpExecArray | null = FRONTMATTER.exec(skillMdText);
  const head: ParsedYaml = parseYaml(match?.[1] ?? "");
  if (head.problem !== "") {
    return { termIds: [], problem: `앞머리를 ${head.problem}` };
  }
  const termIds: unknown = isRecord(head.value) ? (head.value["applies-to"] ?? []) : [];
  if (!isStringList(termIds)) {
    return { termIds: [], problem: "applies-to 는 [용어 id, ...] 글자 목록으로 적어요." };
  }
  return { termIds, problem: "" };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown): item is string => typeof item === "string");
}
