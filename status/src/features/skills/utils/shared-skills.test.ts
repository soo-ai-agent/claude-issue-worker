import { expect, test } from "vitest";

import {
  checkNewSkillName,
  checkSkillsRef,
  checkSkillsRepository,
  filterSkills,
  findSkill,
  readNameAndDescription,
  groupSkills,
  mergeSkills,
  makeRoleSelections,
  findRolesUsingSkill,
  makeSkillBranchName,
  findSkillEntries,
  pickSkillsInGroups,
  makeSkillTemplate,
} from "./shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";
import { SkillSource } from "@/features/skills/types/skill-source";
import type { SkillRow } from "@/features/skills/types/skill-row";
test("스킬 저장소는 빈 값이나 owner/name 만 받고, 버전은 경로를 벗어나는 글자를 받지 않는다", () => {
  expect(["", "soo-ai-agent/agent-skills", "a/b.c_d"].map(checkSkillsRepository)).toEqual([
    null,
    null,
    null,
  ]);
  expect(
    ["agent-skills", "a/b/c", "-a/b", "a/..", "a/b?x", "../a"].every(
      (value) => checkSkillsRepository(value) !== null,
    ),
  ).toBe(true);
  expect(["", "main", "v1.2", "release/2026", "0123abcd"].map(checkSkillsRef)).toEqual([
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(
    ["a..b", "/main", "main/", "a b", "-x"].every((value) => checkSkillsRef(value) !== null),
  ).toBe(true);
});

test("새 스킬 이름은 모양이 맞고 모든 그룹에서 겹치지 않아야 한다", () => {
  expect(checkNewSkillName("my-skill", ["other"])).toBeNull();
  expect(checkNewSkillName("other", ["other"])).not.toBeNull();
  expect(
    ["My", "-a", "a_b", "../x", ""].every((name) => checkNewSkillName(name, []) !== null),
  ).toBe(true);
});

test("스킬 PR 브랜치는 skills/<일>-<이름>-<초> 이다", () => {
  expect(makeSkillBranchName(SkillAction.DELETE, "ts-types", new Date(1700000000500))).toBe(
    "skills/delete-ts-types-1700000000",
  );
});

test("머리말에서 name 과 description 을 읽고, 만든 틀은 다시 읽힌다", () => {
  expect(readNameAndDescription("---\nname: a\ndescription: 설명\n---\n본문")).toEqual({
    name: "a",
    description: "설명",
  });
  expect(readNameAndDescription(makeSkillTemplate("b", "한 줄 설명"))).toEqual({
    name: "b",
    description: "한 줄 설명",
  });
  expect(readNameAndDescription("머리말 없음")).toEqual({ name: "", description: "" });
});

test("파일 목록에서 엔진이 싣는 skills/<그룹>/<이름>/SKILL.md 를 모두 스킬로 고른다", () => {
  expect(
    findSkillEntries([
      "README.md",
      "skills/react/ts-api/SKILL.md",
      "skills/react-web/README.md",
      "skills/common/agentic-coding/SKILL.md",
      "skills/common/agentic-coding/PURPOSE.md",
      "skills/common/Commit_Convention/SKILL.md",
      "skills/team.v2/lint/SKILL.md",
      "skills/common/a/b/SKILL.md",
      "skills/../x/SKILL.md",
      "skills/common/.hidden/SKILL.md",
      "skills/a..b/c/SKILL.md",
    ]),
  ).toEqual([
    { group: "a..b", name: "c", path: "skills/a..b/c" },
    { group: "common", name: "agentic-coding", path: "skills/common/agentic-coding" },
    { group: "common", name: "Commit_Convention", path: "skills/common/Commit_Convention" },
    { group: "react", name: "ts-api", path: "skills/react/ts-api" },
    { group: "team.v2", name: "lint", path: "skills/team.v2/lint" },
  ]);
});

test("로컬과 공유 스킬을 합치면 같은 이름은 로컬이 이긴다", () => {
  const rows = mergeSkills(
    [{ name: "a", description: "로컬 a" }],
    [
      { name: "a", description: "공유 a" },
      { name: "b", description: "공유 b" },
    ],
  );
  expect(rows).toEqual([
    { name: "a", description: "로컬 a", source: SkillSource.LOCAL, overridesShared: true },
    { name: "b", description: "공유 b", source: SkillSource.SHARED, overridesShared: false },
  ]);
});

test("지울 스킬을 늘 싣는 역할을 찾는다", () => {
  expect(
    findRolesUsingSkill({ CLAUDE_WORK_SKILLS: "a, b", CLAUDE_REVIEW_SKILLS: "b" }, "b"),
  ).toEqual(["일꾼", "리뷰어"]);
});

test("찾는 말은 그룹, 이름, 설명에서 대소문자 없이 찾고, 빈 말이면 모두 남긴다", () => {
  const skills = [
    { group: "common", name: "commit-convention", description: "커밋 메시지 규칙" },
    { group: "react", name: "hooks", description: "useEffect 규칙" },
  ];
  expect(filterSkills(skills, "  ")).toEqual(skills);
  expect(filterSkills(skills, "REACT").map((skill) => skill.name)).toEqual(["hooks"]);
  expect(filterSkills(skills, "커밋").map((skill) => skill.name)).toEqual(["commit-convention"]);
  expect(filterSkills([{ name: "local", description: "" }], "loc")).toHaveLength(1);
});

test("스킬은 처음 나온 그룹 순서대로 묶는다", () => {
  const groups = groupSkills([
    { group: "b", name: "x" },
    { group: "a", name: "y" },
    { group: "b", name: "z" },
  ]);
  expect(groups.map((found) => [found.group, found.skills.map((skill) => skill.name)])).toEqual([
    ["b", ["x", "z"]],
    ["a", ["y"]],
  ]);
});

test("주소의 그룹과 이름은 모양이 맞을 때만 찾는다", () => {
  const skills = [{ group: "common", name: "a" }];
  expect(findSkill(skills, "common", "a")).toEqual(skills[0]);
  expect(findSkill(skills, "common", "b")).toBeUndefined();
  expect(findSkill(skills, "..", "a")).toBeUndefined();
  expect(findSkill([{ group: "c/d", name: "a" }], "c/d", "a")).toBeUndefined();
  expect(findSkill(skills, undefined, "a")).toBeUndefined();
});

test("역할마다 고친 값을 저장된 값보다 먼저 쓰고, 없는 스킬은 row 가 null 이다", () => {
  const row: SkillRow = {
    name: "react",
    description: "",
    source: SkillSource.LOCAL,
    overridesShared: false,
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

test("그룹을 고르지 않았으면 모든 스킬을 남긴다", () => {
  expect(pickSkillsInGroups([{ group: "a" }, { group: "b" }], [])).toHaveLength(2);
  expect(pickSkillsInGroups([{ group: "a" }, { group: "b" }], ["b"])).toEqual([{ group: "b" }]);
});
