import { expect, test } from "vitest";

import type { BrainNote } from "@/features/brain/types/brain-note";

import { buildGraph } from "./vault";

function note(path: string, linkedNames: string[]): BrainNote {
  const name: string = path.split("/").pop()!.replace(/\.md$/, "");
  return { path: path, name: name, folder: "", properties: {}, tags: [], linkedNames: linkedNames, wordCount: 0 };
}

test("이름으로 링크를 찾고, 없는 노트는 유령 노드로, 양쪽 링크는 선 하나로 만든다", () => {
  const graph = buildGraph([
    note("brain/Main.md", ["adr-001", "없는 노트"]),
    note("brain/ADR/ADR-001.md", ["Main", "ADR-001"]),
  ]);
  expect(graph.edges).toEqual([
    { source: "brain/Main.md", target: "brain/ADR/ADR-001.md" },
    { source: "brain/Main.md", target: "ghost:없는 노트" },
  ]);
  expect(graph.nodes.find((node) => node.id === "brain/Main.md")?.linkCount).toBe(2);
  expect(graph.nodes.find((node) => node.isGhost)?.name).toBe("없는 노트");
  expect(graph.backlinks.get("brain/Main.md")).toEqual(["brain/ADR/ADR-001.md"]);
});

test("같은 노트를 대소문자만 다르게 두 번 링크해도 한 번만 센다", () => {
  const graph = buildGraph([note("brain/Main.md", []), note("brain/ADR.md", ["Main", "main"])]);
  expect(graph.backlinks.get("brain/Main.md")).toEqual(["brain/ADR.md"]);
});
