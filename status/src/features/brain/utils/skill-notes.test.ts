import { expect, test } from "vitest";

import { buildGraph } from "./graph";
import { makeSkillGroups } from "./skill-notes";
import { type SkillRow, SkillSource } from "@/features/skills/types";
import type { BrainGraph, BrainSkill, BrainSkillGroup } from "@/features/brain/types";

function row(path: string, source: SkillSource): SkillRow {
  const name: string = path.slice(path.lastIndexOf("/") + 1);
  return { name, description: "**ts-types** 도 본다", path, text: "본문", source, isReplacingShared: false };
}

test("스킬을 그룹마다 묶고, 그룹의 점은 자기 스킬에만 잇는다", (): void => {
  const groups: BrainSkillGroup[] = makeSkillGroups([
    row(".claude/skills/claude-issue", SkillSource.LOCAL),
    row("skills/react/ts-types", SkillSource.SHARED),
    row("skills/web/layer-common", SkillSource.SHARED),
  ]);
  expect(groups.map((group: BrainSkillGroup): string => group.note.name)).toEqual(["이 저장소 스킬", "react 스킬", "web 스킬"]);
  expect(groups.map((group: BrainSkillGroup): string => group.location)).toEqual([".claude/skills", "skills/react", "skills/web"]);
  expect(groups.flatMap((group: BrainSkillGroup): string[] => group.skills.map((skill: BrainSkill): string => skill.link))).toEqual([
    "/files?path=.claude%2Fskills%2Fclaude-issue%2FSKILL.md",
    "/skills/react/ts-types",
    "/skills/web/layer-common",
  ]);

  const graph: BrainGraph = buildGraph(groups.flatMap((group: BrainSkillGroup) => [group.note, ...group.skills.map((skill: BrainSkill) => skill.note)]));
  expect(graph.edges).toEqual([
    { source: "이 저장소 스킬", target: ".claude/skills/claude-issue/SKILL.md" },
    { source: "react 스킬", target: "skills/react/ts-types/SKILL.md" },
    { source: "web 스킬", target: "skills/web/layer-common/SKILL.md" },
  ]);
});
