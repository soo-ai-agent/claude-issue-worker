import { describe, expect, it } from "vitest";

import { changedSettings, deleteSkillChange, roleSkillSettings, skillsConnectionSettings } from "./setting-changes";

import { SkillAction } from "@/features/settings/utils/shared-skills";

describe("changedSettings", () => {
  it("저장된 값과 다른 칸만 남긴다. 저장된 적 없는 칸은 빈 글자와 견준다", () => {
    expect(changedSettings({ A: "1", B: "2", C: "" }, { A: "1", B: "0" })).toEqual({ B: "2" });
  });
});

describe("roleSkillSettings", () => {
  it("스킬 이름들을 쉼표로 잇는다", () => {
    expect(roleSkillSettings({ WORKER_SKILLS: ["a", "b"], TESTER_SKILLS: [] }, { TESTER_SKILLS: "x" }))
      .toEqual({ WORKER_SKILLS: "a,b", TESTER_SKILLS: "" });
  });

  it("저장된 값과 같은 스킬을 고른 역할은 뺀다. 순서와 빈칸은 따지지 않는다", () => {
    expect(roleSkillSettings({ WORKER_SKILLS: [], TESTER_SKILLS: ["b", "a"], REVIEWER_SKILLS: ["a"] }, { TESTER_SKILLS: "a, b", REVIEWER_SKILLS: "a,b" }))
      .toEqual({ REVIEWER_SKILLS: "a" });
  });
});

describe("skillsConnectionSettings", () => {
  it("저장소가 있으면 버전과 그룹을 적는다", () => {
    expect(skillsConnectionSettings("o/r", "v1", ["common", "react"]))
      .toEqual({ CLAUDE_SKILLS_REPO: "o/r", CLAUDE_SKILLS_REF: "v1", CLAUDE_SKILLS_GROUPS: "common,react" });
  });

  it("연결을 끊으면 버전과 그룹도 비운다", () => {
    expect(skillsConnectionSettings("", "v1", ["common"]))
      .toEqual({ CLAUDE_SKILLS_REPO: "", CLAUDE_SKILLS_REF: "", CLAUDE_SKILLS_GROUPS: "" });
  });
});

describe("deleteSkillChange", () => {
  it("그 스킬을 지우는 내용을 만든다", () => {
    expect(deleteSkillChange("o/r", { group: "common", name: "x", path: "skills/common/x", description: "", text: "" }))
      .toEqual({ repo: "o/r", action: SkillAction.DELETE, group: "common", name: "x", files: [] });
  });
});
