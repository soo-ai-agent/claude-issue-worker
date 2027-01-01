import type { MarkdownParts } from "@/utils/frontmatter";
import { expect, test } from "vitest";

import { splitFrontmatter } from "./frontmatter";

test("머리말을 떼어 key, value 로 읽는다", (): void => {
  const parts: MarkdownParts = splitFrontmatter('---\nname: claude-issue\ndescription: "이슈로 올려요"\n---\n# 본문\n');
  expect(parts.properties).toEqual([
    ["name", "claude-issue"],
    ["description", "이슈로 올려요"],
  ]);
  expect(parts.body).toBe("# 본문\n");
  expect(splitFrontmatter("# 머리말 없음").properties).toEqual([]);
  expect(splitFrontmatter("---\ndescription: >\n  여러 줄\n  설명\n---\n").properties).toEqual([["description", "여러 줄 설명"]]);
});

test("머리말이 비었으면 본문의 가로줄까지를 머리말로 읽지 않는다", (): void => {
  expect(splitFrontmatter("---\n---\nname: 본문\n\n---\n끝")).toEqual({
    properties: [],
    body: "name: 본문\n\n---\n끝",
  });
});
