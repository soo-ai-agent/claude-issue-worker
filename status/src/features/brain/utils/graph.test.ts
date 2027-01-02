import { expect, test } from "vitest";

import { buildGraph, findNotePath } from "./graph";
import type { BrainNote, BrainGraph, GraphNode } from "@/features/brain/types";

function note(path: string, linkedNames: string[]): BrainNote {
  const name: string = path.split("/").pop()!.replace(/\.md$/, "");
  return { path, name, folder: "", properties: {}, linkedNames, mentionedNames: [], wordCount: 0 };
}

function skill(name: string, mentionedNames: string[]): BrainNote {
  return { ...note(`skills/web/${name}/SKILL.md`, []), name, folder: "에이전트 스킬", mentionedNames };
}

test("이름으로 링크를 찾고, 없는 노트는 유령 노드로, 양쪽 링크는 선 하나로 만든다", (): void => {
  const graph: BrainGraph = buildGraph([note("brain/Main.md", ["adr-001", "없는 노트"]), note("brain/ADR/ADR-001.md", ["Main", "ADR-001"])]);
  expect(graph.edges).toEqual([
    { source: "brain/Main.md", target: "brain/ADR/ADR-001.md" },
    { source: "brain/Main.md", target: "ghost:없는 노트" },
  ]);
  expect(graph.nodes.find((node: GraphNode): boolean => node.id === "brain/Main.md")?.linkCount).toBe(2);
  expect(graph.nodes.find((node: GraphNode): boolean => node.isGhost)?.name).toBe("없는 노트");
  expect(graph.backlinks.get("brain/Main.md")).toEqual(["brain/ADR/ADR-001.md"]);
});

test("같은 노트를 대소문자만 다르게 두 번 링크해도 한 번만 센다", (): void => {
  const graph: BrainGraph = buildGraph([note("brain/Main.md", []), note("brain/ADR.md", ["Main", "main"])]);
  expect(graph.backlinks.get("brain/Main.md")).toEqual(["brain/ADR.md"]);
});

test("폴더를 적은 링크는 그 폴더의 노트로, 이름만 적거나 폴더가 틀린 링크는 이름으로 잇는다", (): void => {
  const notes: BrainNote[] = [note("brain/Main.md", []), note("brain/ADR/Main.md", [])];
  expect(findNotePath(notes, "adr/Main")).toBe("brain/ADR/Main.md");
  expect(findNotePath(notes, "brain/ADR/Main")).toBe("brain/ADR/Main.md");
  expect(findNotePath(notes, "Main")).toBe("brain/Main.md");
  expect(findNotePath(notes, "옛 폴더/Main")).toBe("brain/Main.md");
});

test("글에 이름이 적힌 스킬은 잇고, 없는 스킬의 이름은 점을 만들지 않는다", (): void => {
  const main: BrainNote = { ...note("brain/Main.md", ["react"]), mentionedNames: ["ts-types", "no-skill"] };
  const graph: BrainGraph = buildGraph([main, skill("react", ["ts-types", "react"]), skill("ts-types", [])]);
  expect(graph.edges).toEqual([
    { source: "brain/Main.md", target: "skills/web/react/SKILL.md" },
    { source: "brain/Main.md", target: "skills/web/ts-types/SKILL.md" },
    { source: "skills/web/react/SKILL.md", target: "skills/web/ts-types/SKILL.md" },
  ]);
  expect(graph.nodes).toHaveLength(3);
  expect(graph.backlinks.get("skills/web/ts-types/SKILL.md")).toEqual(["brain/Main.md", "skills/web/react/SKILL.md"]);
});
