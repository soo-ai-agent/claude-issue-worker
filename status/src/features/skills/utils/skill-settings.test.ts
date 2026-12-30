import { describe, expect, it, test } from "vitest";

import {
  makeDeleteChange,
  makeChangedRoleSettings,
  makeConnectionSettings,
  makeRoleSelections,
  findRolesUsingSkill,
  removeSavedEdits,
} from "./skill-settings";
import { SkillAction, SkillSource, type SkillRow } from "@/features/skills/types";

test("지울 스킬을 늘 싣는 역할을 찾는다", () => {
  expect(
    findRolesUsingSkill({ CLAUDE_WORK_SKILLS: "a, b", CLAUDE_REVIEW_SKILLS: "b" }, "b"),
  ).toEqual(["일꾼", "리뷰어"]);
});

test("역할마다 고친 값을 저장된 값보다 먼저 쓰고, 없는 스킬은 row 가 null 이다", () => {
  const row: SkillRow = {
    name: "react",
    description: "",
    source: SkillSource.LOCAL,
    isReplacingShared: false,
  };
  const roles = makeRoleSelections(
    { CLAUDE_TEST_SKILLS: ["react"] },
    { CLAUDE_WORK_SKILLS: "gone", CLAUDE_TEST_SKILLS: "old" },
    [row],
  );
  expect(roles.map((role) => role.selected)).toEqual([
    [{ name: "gone", row: null }],
    [{ name: "react", row }],
    [],
  ]);
});

describe("makeChangedRoleSettings", () => {
  it("스킬 이름들을 쉼표로 잇는다", () => {
    expect(
      makeChangedRoleSettings(
        { WORKER_SKILLS: ["a", "b"], TESTER_SKILLS: [] },
        { TESTER_SKILLS: "x" },
      ),
    ).toEqual({ WORKER_SKILLS: "a,b", TESTER_SKILLS: "" });
  });

  it("저장된 값과 같은 스킬을 고른 역할은 뺀다. 순서와 빈칸은 따지지 않는다", () => {
    expect(
      makeChangedRoleSettings(
        { WORKER_SKILLS: [], TESTER_SKILLS: ["b", "a"], REVIEWER_SKILLS: ["a"] },
        { TESTER_SKILLS: "a, b", REVIEWER_SKILLS: "a,b" },
      ),
    ).toEqual({ REVIEWER_SKILLS: "a" });
  });
});

test("저장을 누른 뒤 더 고친 역할만 남긴다", () => {
  const sent = { WORKER_SKILLS: ["a"], TESTER_SKILLS: ["b"] };
  const latest = { ...sent, TESTER_SKILLS: ["b", "c"], REVIEWER_SKILLS: ["d"] };
  expect(removeSavedEdits(latest, sent)).toEqual({
    TESTER_SKILLS: ["b", "c"],
    REVIEWER_SKILLS: ["d"],
  });
});

describe("makeConnectionSettings", () => {
  it("저장소가 있으면 버전과 그룹을 적는다", () => {
    expect(makeConnectionSettings("o/r", "v1", ["common", "react"])).toEqual({
      CLAUDE_SKILLS_REPO: "o/r",
      CLAUDE_SKILLS_REF: "v1",
      CLAUDE_SKILLS_GROUPS: "common,react",
    });
  });

  it("연결을 끊으면 버전과 그룹도 비운다", () => {
    expect(makeConnectionSettings("", "v1", ["common"])).toEqual({
      CLAUDE_SKILLS_REPO: "",
      CLAUDE_SKILLS_REF: "",
      CLAUDE_SKILLS_GROUPS: "",
    });
  });
});

describe("makeDeleteChange", () => {
  it("그 스킬을 지우는 내용을 만든다", () => {
    expect(
      makeDeleteChange("o/r", {
        group: "common",
        name: "x",
        path: "skills/common/x",
        description: "",
        text: "",
      }),
    ).toEqual({ repo: "o/r", action: SkillAction.DELETE, group: "common", name: "x", files: [] });
  });
});
