import { expect, test, vi, type Mock } from "vitest";

import {
  getNewNameProblem,
  getRefProblem,
  getRepositoryProblem,
  filterSkills,
  findSkill,
  groupSkills,
  mergeSkills,
  makeSkillBranchName,
  findSkillEntries,
  pickSkillsInGroups,
  makeSkillTemplate,
} from "./shared-skills";
import { openSkillPull } from "@/features/skills/api/save-skill-change";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { SkillSource } from "@/features/skills/types/skill-source";
import { api } from "@/lib/api-client";
import { getSkillDescription } from "@/lib/github/setup";
import { splitFrontmatter } from "@/utils/frontmatter";

test("스킬 저장소는 빈 값이나 owner/name 만 받고, 버전은 경로를 벗어나는 글자를 받지 않는다", (): void => {
  expect(["", "soo-ai-agent/agent-skills", "a/b.c_d", "kim_acme/skills"].map(getRepositoryProblem)).toEqual([null, null, null, null]);
  expect(["agent-skills", "a/b/c", "-a/b", "a/..", "a/b?x", "../a"].every((value: string): boolean => getRepositoryProblem(value) !== null)).toBe(true);
  expect(["", "main", "v1.2", "release/2026", "0123abcd"].map(getRefProblem)).toEqual([null, null, null, null, null]);
  expect(["a..b", "/main", "main/", "a b", "-x"].every((value: string): boolean => getRefProblem(value) !== null)).toBe(true);
});

test("새 스킬 이름은 모양이 맞고 모든 그룹에서 겹치지 않아야 한다", (): void => {
  expect(getNewNameProblem("my-skill", ["other"])).toBeNull();
  expect(getNewNameProblem("other", ["other"])).not.toBeNull();
  expect(["My", "-a", "a_b", "../x", ""].every((name: string): boolean => getNewNameProblem(name, []) !== null)).toBe(true);
});

test("스킬 PR 브랜치는 skills/<일>-<이름>-<초> 이다", (): void => {
  expect(makeSkillBranchName(SkillAction.DELETE, "ts-types", new Date(1700000000500))).toBe("skills/delete-ts-types-1700000000");
});

test("고치는 사이 기본 브랜치의 파일이 바뀌었거나 지워졌으면 브랜치를 만들지 않는다", async (): Promise<void> => {
  const path: string = "skills/common/a/SKILL.md";
  const post: Mock<<T>(path: string, data: unknown) => Promise<T>> = vi.spyOn(api, "post").mockResolvedValue({ html_url: "url" });
  const put: Mock<(path: string, data?: unknown) => Promise<void>> = vi.spyOn(api, "put").mockResolvedValue();
  let baseFiles = [{ path, type: "blob", sha: "new" }];
  vi.spyOn(api, "get").mockImplementation(async (url: string): Promise<any> => {
    if (url.includes("/branches/")) {
      return { commit: { sha: "base" } };
    }
    if (url.includes("/git/trees/")) {
      return { tree: baseFiles };
    }
    if (url.includes("/contents/")) {
      return { content: "", size: 0, sha: "new" };
    }
    return { default_branch: "main" };
  });
  const change = { repo: "me/skills", action: SkillAction.UPDATE, group: "common", name: "a" };

  function openPull(sha: string): Promise<string> {
    return openSkillPull({ ...change, files: [{ path, text: "내 글", sha }] });
  }

  await expect(openPull("old")).rejects.toThrow("기본 브랜치");
  baseFiles = [];
  await expect(openPull("new")).rejects.toThrow("기본 브랜치");
  expect(post).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();

  baseFiles = [{ path, type: "blob", sha: "new" }];
  expect(await openPull("new")).toBe("url");
  vi.restoreAllMocks();
});

test("머리말에서 name 과 description 을 읽고, 만든 틀은 다시 읽힌다", (): void => {
  const template: string = makeSkillTemplate("b", "한 줄 설명");
  expect(getSkillDescription("---\nname: a\ndescription: 설명\n---\n본문")).toBe("설명");
  expect(getSkillDescription(template)).toBe("한 줄 설명");
  expect(getSkillDescription("머리말 없음")).toBe("");
  expect(splitFrontmatter(template).properties).toContainEqual(["name", "b"]);
});

test("파일 목록에서 엔진이 싣는 skills/<그룹>/<이름>/SKILL.md 를 모두 스킬로 고른다", (): void => {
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

test("로컬과 공유 스킬을 합치면 같은 이름은 로컬이 이긴다", (): void => {
  const rows: SkillRow[] = mergeSkills(
    [{ name: "a", description: "로컬 a" }],
    [
      { name: "a", description: "공유 a" },
      { name: "b", description: "공유 b" },
    ],
  );
  expect(rows).toEqual([
    { name: "a", description: "로컬 a", source: SkillSource.LOCAL, isReplacingShared: true },
    { name: "b", description: "공유 b", source: SkillSource.SHARED, isReplacingShared: false },
  ]);
});

test("찾는 말은 그룹, 이름, 설명에서 대소문자 없이 찾고, 빈 말이면 모두 남긴다", (): void => {
  const skills = [
    { group: "common", name: "commit-convention", description: "커밋 메시지 규칙" },
    { group: "react", name: "hooks", description: "useEffect 규칙" },
  ];
  expect(filterSkills(skills, "  ")).toEqual(skills);
  expect(filterSkills(skills, "REACT").map((skill): string => skill.name)).toEqual(["hooks"]);
  expect(filterSkills(skills, "커밋").map((skill): string => skill.name)).toEqual(["commit-convention"]);
  expect(filterSkills([{ name: "local", description: "" }], "loc")).toHaveLength(1);
});

test("스킬은 처음 나온 그룹 순서대로 묶는다", (): void => {
  const groups = groupSkills([
    { group: "b", name: "x" },
    { group: "a", name: "y" },
    { group: "b", name: "z" },
  ]);
  expect(groups.map((found): (string | string[])[] => [found.group, found.skills.map((skill): string => skill.name)])).toEqual([
    ["b", ["x", "z"]],
    ["a", ["y"]],
  ]);
});

test("주소의 그룹과 이름은 모양이 맞을 때만 찾는다", (): void => {
  const skills = [{ group: "common", name: "a" }];
  expect(findSkill(skills, "common", "a")).toEqual(skills[0]);
  expect(findSkill(skills, "common", "b")).toBeUndefined();
  expect(findSkill(skills, "..", "a")).toBeUndefined();
  expect(findSkill([{ group: "c/d", name: "a" }], "c/d", "a")).toBeUndefined();
  expect(findSkill(skills, undefined, "a")).toBeUndefined();
});

test("그룹을 고르지 않았으면 모든 스킬을 남긴다", (): void => {
  expect(pickSkillsInGroups([{ group: "a" }, { group: "b" }], [])).toHaveLength(2);
  expect(pickSkillsInGroups([{ group: "a" }, { group: "b" }], ["b"])).toEqual([{ group: "b" }]);
});
