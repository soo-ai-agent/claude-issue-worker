import { describe, expect, it } from "vitest";

import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import {
  makeOntologyDrawing,
  makeOntologyTermRows,
} from "@/features/skills/utils/ontology-drawing";
import {
  EdgeKind,
  NodeKind,
  type OntologyGraphNode,
  TERM_RADIUS,
} from "@/features/skills/utils/ontology-graph";

function termOf(id: string, parentIds: string[]): Term {
  return {
    id,
    label: id.toUpperCase(),
    description: "",
    parentIds,
    aliases: [],
    isAlways: false,
    detect: null,
  };
}

function nodeOf(id: string): OntologyGraphNode {
  return { id, kind: NodeKind.TERM, label: id, title: id, isMatched: false, skill: null };
}

describe("makeOntologyDrawing", () => {
  it("상위 용어로 가는 선은 점 테두리에서 멈추고, 자리를 모르는 점의 선은 뺀다", () => {
    const lines = makeOntologyDrawing(
      {
        nodes: [nodeOf("a"), nodeOf("b"), nodeOf("lost")],
        edges: [
          { source: "a", target: "b", kind: EdgeKind.IS_A, isMatched: false },
          { source: "a", target: "lost", kind: EdgeKind.IS_A, isMatched: false },
        ],
      },
      {
        points: new Map([
          ["a", { x: 0, y: 0 }],
          ["b", { x: 0, y: 100 }],
        ]),
        labelY: new Map(),
        width: 10,
        height: 10,
      },
    ).lines;
    expect(lines.map((line) => line.end.y)).toEqual([100 - TERM_RADIUS - 1]);
  });
});

describe("makeOntologyTermRows", () => {
  it("용어마다 상위 용어 이름과 붙은 스킬을 모은다", () => {
    const skill: SkillNode = {
      group: "web",
      name: "react",
      path: "",
      description: "",
      appliesTo: ["b", "b"],
      hasAppliesTo: true,
    };
    const rows = makeOntologyTermRows(
      { terms: [termOf("a", []), termOf("b", ["a", "none"])] },
      [skill],
      new Set(["a"]),
    );
    expect(rows.map((row) => row.parentLabels)).toEqual([[], ["A", "none"]]);
    expect(rows.map((row) => row.skills.length)).toEqual([0, 1]);
    expect(rows.map((row) => row.isInProject)).toEqual([true, false]);
  });
});
