import { expect, it, vi } from "vitest";

import { api } from "@/lib/api-client";
import { fetchTextFile, getGitHubFileUrl, isBinaryPath } from "@/lib/github/contents";
import { makeBase64Text } from "@/utils/base64";

it("확장자로 글이 아닌 파일을 가린다", () => {
  expect(isBinaryPath("logo.PNG")).toBe(true);
  expect(isBinaryPath("README.md")).toBe(false);
});

it("파일 주소의 특수 글자는 감싸고 폴더의 / 는 남긴다", () => {
  expect(getGitHubFileUrl("claude/issue-1", "a b/c#1.ts")).toMatch(
    /\/blob\/claude\/issue-1\/a%20b\/c%231\.ts$/,
  );
});

it("1MB 를 넘어 내용이 비어 온 파일은 blob 으로 다시 읽는다", async () => {
  const get = vi
    .spyOn(api, "get")
    .mockResolvedValueOnce({
      sha: "big",
      size: 1_200_000,
      content: "",
      git_url: "https://api.github.com/blobs/big",
    })
    .mockResolvedValueOnce({ content: makeBase64Text("큰 글") });
  expect(await fetchTextFile("threads/web/t.json", "claude-workspace")).toEqual({
    text: "큰 글",
    sha: "big",
  });
  expect(get).toHaveBeenLastCalledWith("https://api.github.com/blobs/big");
});
