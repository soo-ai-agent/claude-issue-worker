import type { ParsedVocabulary } from "@/features/skills/utils/vocabulary";
import type { Ontology } from "@/features/skills/utils/ontology";
import { expect, test } from "vitest";

import { buildOntology } from "./ontology";
import { parseVocabulary, readAppliesTo } from "./vocabulary";
import { MatchReason } from "@/features/skills/types/match-reason";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SharedSkill as OntologySkill } from "@/features/skills/types/shared-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";

const VOCABULARY: string = `
version: 1
terms:
  common: { label: 공통, always: true }
  backend: { label: 백엔드 }
  frontend: { label: 프론트엔드 }
  mobile: { label: 모바일 }
  kotlin: { label: Kotlin, detect: { ext: [.kt] } }
  spring: { label: Spring, is-a: [backend], detect: { deps: [org.springframework.boot] } }
  kotlin-spring:
    label: Kotlin Spring
    is-a: [spring, kotlin]
    detect: { deps: [org.springframework.boot], ext: [.kt] }
  react: { label: React, is-a: [frontend], detect: { deps: [react] } }
  react-native:
    label: React Native
    is-a: [mobile, react]
    aliases: [rn, expo]
    detect: { deps: [react-native, expo] }
  docs: { label: 문서 작성 }
`;

const NO_SIGNALS: ProjectSignals = { paths: [], dependencies: [], buildText: "" };

function skill(group: string, name: string, head: string = ""): OntologySkill {
  return {
    group,
    name,
    path: `skills/${group}/${name}`,
    description: "",
    text: `---\nname: ${name}\n${head}---\nbody`,
  };
}

function ids(matches: readonly TermMatch[]): string[] {
  return matches.map((match: TermMatch): string => match.termId);
}

test("용어집은 모양이 틀린 용어와 값을 버리고 알린다", (): void => {
  const parsed: ParsedVocabulary = parseVocabulary(`
terms:
  ok: { label: 좋음, is-a: backend, always: yes }
  Bad_Id: { label: 나쁨 }
  nolabel: { description: 설명만 }
  rule: { label: 규칙, detect: { files: tsconfig.json } }
`);
  expect(parsed.vocabulary.terms.map((term: Term): string => term.id)).toEqual(["ok", "rule"]);
  expect(parsed.vocabulary.terms[0]).toMatchObject({ parentIds: [], isAlways: false });
  expect(parsed.vocabulary.terms[1].detect).toBeNull();
  expect(parsed.problems).toHaveLength(5);
  expect(parseVocabulary("terms: [a, b]").problems).toHaveLength(1);
  expect(parseVocabulary("terms: {a: [").problems[0]).toContain("YAML");
});

test("applies-to 는 머리말의 글자 목록이고, 없거나 비면 null 이다", (): void => {
  expect(readAppliesTo("---\nname: a\napplies-to: [react, docs]\n---\n")).toEqual(["react", "docs"]);
  expect(readAppliesTo("---\nname: a\napplies-to: []\n---\n")).toBeNull();
  expect(readAppliesTo("---\nname: a\n---\napplies-to: [react]")).toBeNull();
  expect(readAppliesTo("---\n---\napplies-to: [react]\n---\n")).toBeNull();
  expect(readAppliesTo("본문만")).toBeNull();
  expect((): string[] | null => readAppliesTo("---\napplies-to: react\n---\n")).toThrow("글자 목록");
  expect((): string[] | null => readAppliesTo("---\napplies-to: [react, 1]\n---\n")).toThrow("글자 목록");
  expect((): string[] | null => readAppliesTo("---\napplies-to: [\n---\n")).toThrow("YAML");
});

test("잘못 적은 applies-to 는 그룹으로 대신하지 않고 알리며, 본문을 못 읽은 스킬도 알린다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(VOCABULARY);
  const ontology: Ontology = buildOntology(vocabulary, [skill("react", "bad", "applies-to: react\n"), skill("misc", "bad", "applies-to: [docs, 1]\n"), { ...skill("react", "unread"), text: "" }], {
    ...NO_SIGNALS,
    dependencies: ["react"],
  });
  expect(ontology.skills.slice(0, 2).map((node: SkillNode): string[] => node.appliesTo)).toEqual([[], []]);
  expect(ontology.problems).toEqual([
    expect.stringContaining("본문을 읽지 못한 스킬이 1개"),
    "스킬 react/bad: applies-to 는 [용어 id, ...] 글자 목록으로 적어요.",
    "스킬 misc/bad: applies-to 는 [용어 id, ...] 글자 목록으로 적어요.",
  ]);
  expect(ontology.recommendation.skills.map((item: RecommendedSkill): string => item.skill.name)).toEqual(["unread"]);
});

test("always 용어가 뒤에 있어도 ALWAYS 가 먼저이고, detect 의 빈 글자는 버린다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(`
terms:
  ts: { label: TS, detect: { files: [tsconfig.json] } }
  any: { label: 아무거나, detect: { ext: [""], deps: [""] } }
  common: { label: 공통, always: true }
`);
  const matches: TermMatch[] = buildOntology(vocabulary, [], { ...NO_SIGNALS, paths: ["tsconfig.json"] }).recommendation.projectTerms;
  expect(matches.map((match: TermMatch): string[] => [match.termId, match.reason])).toEqual([
    ["common", MatchReason.ALWAYS],
    ["ts", MatchReason.DETECTED],
  ]);
  expect(vocabulary.terms[1].detect).toBeNull();
});

test("맞은 용어의 상위까지 프로젝트 용어가 되고, detect 는 키끼리 AND, 목록 안은 OR 이다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(VOCABULARY);
  const spring: ProjectSignals = {
    paths: ["src/Main.java"],
    dependencies: [],
    buildText: "id 'org.springframework.boot'",
  };
  const javaOnly: TermMatch[] = buildOntology(vocabulary, [], spring).recommendation.projectTerms;
  expect(ids(javaOnly)).toEqual(["common", "spring", "backend"]);
  expect(javaOnly[2]).toMatchObject({ reason: MatchReason.INHERITED, viaTermId: "spring" });

  const kotlin: TermMatch[] = buildOntology(vocabulary, [], {
    ...spring,
    paths: ["app/src/A.kt", "app/src/B.kt"],
  }).recommendation.projectTerms;
  expect(ids(kotlin).sort()).toEqual(["backend", "common", "kotlin", "kotlin-spring", "spring"]);
  expect(kotlin.find((match: TermMatch): boolean => match.termId === "kotlin-spring")).toMatchObject({
    reason: MatchReason.DETECTED,
    evidence: ["org.springframework.boot", "app/src/A.kt", "app/src/B.kt"],
  });

  const expo: TermMatch[] = buildOntology(vocabulary, [], { ...NO_SIGNALS, dependencies: ["expo"] }).recommendation.projectTerms;
  expect(ids(expo).sort()).toEqual(["common", "frontend", "mobile", "react", "react-native"]);
});

test("is-a 의 없는 용어, 순환, 겹친 alias 를 알리고 순환이 있어도 닫힘은 끝난다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(`
terms:
  a: { label: A, is-a: [b, ghost], detect: { files: [a.txt] } }
  b: { label: B, is-a: [a], aliases: [x] }
  c: { label: C, aliases: [x, a] }
`);
  const ontology: Ontology = buildOntology(vocabulary, [], { ...NO_SIGNALS, paths: ["deep/a.txt"] });
  expect(ontology.problems).toEqual([
    "용어 a 의 is-a 에 용어집에 없는 ghost 가 있어요.",
    "is-a 가 돌아요: a → b → a",
    "용어 c 의 alias x 가 용어 b 의 이름과 겹쳐요.",
    "용어 c 의 alias a 가 용어 a 의 이름과 겹쳐요.",
  ]);
  expect(ids(ontology.recommendation.projectTerms)).toEqual(["a", "b"]);
});

test("applies-to 의 다른 이름은 본 이름을 안내하고, 그룹 이름이 용어면 대신 쓰고 아니면 그룹을 알린다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(VOCABULARY);
  const ontology: Ontology = buildOntology(
    vocabulary,
    [skill("react", "hooks"), skill("mobile", "nav", "applies-to: [rn, unknown]\n"), skill("misc", "one"), skill("misc", "two"), skill("misc", "three", "applies-to: [docs]\n")],
    NO_SIGNALS,
  );
  expect(ontology.skills[0]).toMatchObject({ appliesTo: ["react"], hasAppliesTo: false });
  expect(ontology.problems).toEqual([
    "스킬 mobile/nav 의 applies-to 에 다른 이름 rn 를 썼어요. 본 이름 react-native 를 쓰세요.",
    "스킬 mobile/nav 의 applies-to 에 용어집에 없는 unknown 가 있어요.",
    "그룹 misc 의 스킬 one, two 는 applies-to 가 없고 그룹 이름도 용어가 아니에요. 그룹 misc 을 용어집에 더하거나 스킬에 applies-to 를 적어 주세요.",
  ]);
  expect(ontology.recommendation.unclassified.map((node: SkillNode): string => node.name)).toEqual(["one", "two"]);
});

test("추천 스킬이 든 그룹을 이름순으로 싣고, 용어집이 없으면 추천을 비운다", (): void => {
  const { vocabulary }: ParsedVocabulary = parseVocabulary(VOCABULARY);
  const skills: OntologySkill[] = [skill("react", "hooks"), skill("common", "commit"), skill("backend", "api"), skill("writing", "guide", "applies-to: [docs, frontend]\n")];
  const ontology: Ontology = buildOntology(vocabulary, skills, { ...NO_SIGNALS, dependencies: ["react"] });
  expect(ontology.recommendation.skills.map((item: RecommendedSkill): (string | string[])[] => [item.skill.name, item.matchedTermIds])).toEqual([
    ["hooks", ["react"]],
    ["commit", ["common"]],
    ["guide", ["frontend"]],
  ]);
  expect(ontology.recommendation.groups).toEqual(["common", "react", "writing"]);

  const empty: Ontology = buildOntology(null, skills, NO_SIGNALS);
  expect(empty.skills).toHaveLength(4);
  expect(empty.recommendation).toEqual({
    projectTerms: [],
    skills: [],
    unclassified: [],
    groups: [],
  });
  expect(empty.problems).toEqual([]);
});
