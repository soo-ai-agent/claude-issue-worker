import { expect, test, vi } from "vitest";

import { fetchTextFile, saveTextFile } from "@/lib/github/contents";

import { getSkillDescription, importBundle } from "./setup";

vi.mock("@/lib/api-client", () => ({ GITHUB_API: "", api: {} }));
vi.mock("@/lib/github/contents", () => ({
  fetchFolder: vi.fn(),
  fetchTextFile: vi.fn(),
  saveTextFile: vi.fn(),
}));

test("한 줄과 여러 줄 description 을 읽는다", () => {
  expect(getSkillDescription('---\nname: a\ndescription: "짧은 설명"\n---\n본문')).toBe(
    "짧은 설명",
  );
  expect(
    getSkillDescription("---\nname: a\ndescription: >\n  첫 줄\n  둘째 줄\nlicense: MIT\n---\n"),
  ).toBe("첫 줄 둘째 줄");
  expect(getSkillDescription("---\nname: a\ndescription: >-\n  첫 줄\n  둘째 줄\n---\n")).toBe(
    "첫 줄 둘째 줄",
  );
  expect(getSkillDescription("# 머리말 없음")).toBe("");
});

test("묶음을 가져올 때 지금 내용과 같은 파일은 쓰지 않고, 쓴 경로만 돌려준다", async () => {
  vi.mocked(fetchTextFile).mockResolvedValue({ text: "같은 내용", sha: "a" });
  const files = { ".github/claude.yml": "같은 내용", ".mcp.json": "다른 내용" };
  expect(await importBundle({ repository: "o/r", files })).toEqual([".mcp.json"]);
  expect(vi.mocked(saveTextFile)).toHaveBeenCalledTimes(1);
  expect(
    await importBundle({
      repository: "o/r",
      files: { ".github/claude.yml": "같은 내용", ".mcp.json": null },
    }),
  ).toEqual([]);
  expect(vi.mocked(saveTextFile)).toHaveBeenCalledTimes(1);
});
