import { describe, expect, it, test } from "vitest";

import { isHelpfulSkill, makeDeleteChange, makeConnectionSettings, findPartsUsingSkill } from "./skill-settings";
import { AgentPart } from "@/features/skills/types/agent-part";
import { SkillAction } from "@/features/skills/types/skill-action";

test("지울 스킬을 늘 읽는 기능을 찾는다", (): void => {
  expect(findPartsUsingSkill({ CLAUDE_ISSUE_SKILLS: "a, b", CLAUDE_REVIEW_SKILLS: "b" }, "b")).toEqual(["새 이슈", "리뷰어"]);
});

test("이름의 낱말로 그 기능에 도움되는 스킬을 가린다", (): void => {
  expect(isHelpfulSkill("claude-issue", AgentPart.ISSUE)).toBe(true);
  expect(isHelpfulSkill("code-reviewer", AgentPart.REVIEW)).toBe(true);
  expect(isHelpfulSkill("code-reviewer", AgentPart.ISSUE)).toBe(false);
  expect(isHelpfulSkill("latest-news", AgentPart.TEST)).toBe(false);
});

describe("makeConnectionSettings", (): void => {
  it("저장소가 있으면 버전과 그룹을 적는다", (): void => {
    expect(makeConnectionSettings("o/r", "v1", ["common", "react"])).toEqual({
      CLAUDE_SKILLS_REPO: "o/r",
      CLAUDE_SKILLS_REF: "v1",
      CLAUDE_SKILLS_GROUPS: "common,react",
    });
  });

  it("연결을 끊으면 버전과 그룹도 비운다", (): void => {
    expect(makeConnectionSettings("", "v1", ["common"])).toEqual({
      CLAUDE_SKILLS_REPO: "",
      CLAUDE_SKILLS_REF: "",
      CLAUDE_SKILLS_GROUPS: "",
    });
  });
});

describe("makeDeleteChange", (): void => {
  it("그 스킬을 지우는 내용을 만든다", (): void => {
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
