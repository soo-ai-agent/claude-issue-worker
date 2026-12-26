import { expect, it } from "vitest";

import { getGitHubFileUrl, isBinaryPath } from "@/lib/github/contents";

it("확장자로 글이 아닌 파일을 가린다", () => {
  expect(isBinaryPath("logo.PNG")).toBe(true);
  expect(isBinaryPath("README.md")).toBe(false);
});

it("파일 주소의 특수 글자는 감싸고 폴더의 / 는 남긴다", () => {
  expect(getGitHubFileUrl("claude/issue-1", "a b/c#1.ts")).toMatch(/\/blob\/claude\/issue-1\/a%20b\/c%231\.ts$/);
});
