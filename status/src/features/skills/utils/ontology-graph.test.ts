import { expect, test } from "vitest";

import { buildOntologyGraph, EdgeKind, layoutOntology, SKILL_RADIUS } from "./ontology-graph";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

function term(id: string, isA: string[] = []): Term {
  return { id: id, label: id, description: "", isA: isA, aliases: [], always: false, detect: null };
}

function skill(group: string, name: string, appliesTo: string[], declared: boolean): SkillNode {
  return { group: group, name: name, path: `skills/${group}/${name}`, description: "", appliesTo: appliesTo, declared: declared };
}

const VOCABULARY: Vocabulary = { terms: [term("backend"), term("spring", ["backend", "missing"]), term("react")] };
const SPRING: SkillNode = skill("backend", "spring-api", ["spring"], true);
const REACT: SkillNode = skill("react", "hooks", ["react"], false);
const LOOSE: SkillNode = skill("misc", "notes", [], false);

test("is-a 와 applies-to 를 선으로 잇고, 그룹 대체와 없는 용어를 가른다", () => {
  const graph = buildOntologyGraph(VOCABULARY, [SPRING, REACT, LOOSE], new Set(["backend", "spring"]), [{ skill: SPRING, terms: ["spring"] }], false);
  expect(graph.nodes).toHaveLength(6);
  expect(graph.edges.map((edge) => [edge.source, edge.target, edge.kind, edge.isMatched])).toEqual([
    // 용어집에 없는 missing 은 버린다
    ["term:spring", "term:backend", EdgeKind.IS_A, true],
    ["skill:backend/spring-api", "term:spring", EdgeKind.APPLIES_TO, true],
    ["skill:react/hooks", "term:react", EdgeKind.GROUP, false],
  ]);
  expect(graph.nodes.find((node): boolean => node.id === "skill:misc/notes")?.isMatched).toBe(false);
});

test("용어만 보기면 스킬 노드와 그 선을 뺀다", () => {
  const graph = buildOntologyGraph(VOCABULARY, [SPRING], new Set(), [], true);
  expect(graph.nodes.map((node) => node.id)).toEqual(["term:backend", "term:spring", "term:react"]);
  expect(graph.edges.every((edge): boolean => edge.kind === EdgeKind.IS_A)).toBe(true);
});

test("같은 is-a 나 applies-to 가 두 번 적혀도 선은 하나만 긋는다", () => {
  const vocabulary: Vocabulary = { terms: [term("backend"), term("spring", ["backend", "backend"])] };
  const twice: SkillNode = skill("backend", "api", ["spring", "spring"], true);
  const graph = buildOntologyGraph(vocabulary, [twice], new Set(), [], false);
  expect(graph.edges.map((edge) => `${edge.source}>${edge.target}`)).toEqual([
    "term:spring>term:backend",
    "skill:backend/api>term:spring",
  ]);
});

test("층 배치는 하위 용어를 상위보다 아래에 두고, 같은 층 용어를 겹치지 않게 띄운다", () => {
  const vocabulary: Vocabulary = { terms: [term("backend"), term("frontend"), term("spring", ["backend"]), term("kotlin-spring", ["spring"])] };
  const skills: SkillNode[] = Array.from({ length: 12 }, (_, index) => skill("kotlin", `s${index}`, ["kotlin-spring"], true));
  const { points } = layoutOntology(buildOntologyGraph(vocabulary, skills, new Set(), [], false));
  const at = (id: string) => points.get(`term:${id}`)!;
  expect(at("spring").y).toBeGreaterThan(at("backend").y);
  expect(at("kotlin-spring").y).toBeGreaterThan(at("spring").y);
  expect(Math.abs(at("frontend").x - at("backend").x)).toBeGreaterThan(40);
  expect(points.size).toBe(4 + 12);
});

test("용어 이름은 스킬 고리 바깥 아래에 적고, 고리의 맨 위와 맨 아래는 용어끼리 잇는 선이 지나게 비운다", () => {
  const vocabulary: Vocabulary = { terms: [term("backend"), term("spring", ["backend"])] };
  const skills: SkillNode[] = Array.from({ length: 5 }, (_, index) => skill("kotlin", `s${index}`, ["spring"], true));
  const { points, labelY } = layoutOntology(buildOntologyGraph(vocabulary, skills, new Set(), [], false));
  const center = points.get("term:spring")!;
  const ring = skills.map((item) => points.get(`skill:kotlin/${item.name}`)!);
  // 이름은 가장 아래 스킬 점보다 아래다
  expect(labelY.get("term:spring")!).toBeGreaterThan(Math.max(...ring.map((point) => point.y)) + 4);
  // 중심을 지나는 세로선에 점 반지름 안으로 다가온 스킬 점은 없다
  expect(ring.some((point): boolean => Math.abs(point.x - center.x) <= SKILL_RADIUS)).toBe(false);
  // 스킬이 없는 용어의 이름은 점 바로 아래다
  expect(labelY.get("term:backend")! - points.get("term:backend")!.y).toBeLessThan(30);
});

test("스킬이 많은 고리에서도 스킬 점이 용어끼리 잇는 세로선에 얹히지 않고, 점끼리도 겹치지 않는다", () => {
  for (const count of [1, 2, 8, 12, 19, 40]) {
    const vocabulary: Vocabulary = { terms: [term("backend"), term("spring", ["backend"])] };
    const skills: SkillNode[] = Array.from({ length: count }, (_, index) => skill("kotlin", `s${index}`, ["spring"], true));
    const { points } = layoutOntology(buildOntologyGraph(vocabulary, skills, new Set(), [], false));
    const center = points.get("term:spring")!;
    const ring = skills.map((item) => points.get(`skill:kotlin/${item.name}`)!);
    expect(Math.min(...ring.map((point) => Math.abs(point.x - center.x)))).toBeGreaterThan(SKILL_RADIUS);
    const gaps: number[] = ring.flatMap((a, i) => ring.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
    expect(Math.min(Infinity, ...gaps)).toBeGreaterThan(2 * SKILL_RADIUS);
  }
});
