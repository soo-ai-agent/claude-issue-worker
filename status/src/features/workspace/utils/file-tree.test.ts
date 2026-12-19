import { expect, test } from "vitest";

import { buildTree, isBinaryPath, isMarkdownPath } from "./file-tree";

const ENTRIES = [
  { path: "README.md", type: "blob" },
  { path: "src", type: "tree" },
  { path: "src/b.ts", type: "blob" },
  { path: "src/a", type: "tree" },
  { path: "src/a/x.ts", type: "blob" },
];

test("폴더를 먼저, 이름 순서로 나무를 만든다", () => {
  expect(buildTree(ENTRIES, "")).toEqual([
    {
      name: "src", path: "src", children: [
        { name: "a", path: "src/a", children: [{ name: "x.ts", path: "src/a/x.ts" }] },
        { name: "b.ts", path: "src/b.ts" },
      ],
    },
    { name: "README.md", path: "README.md" },
  ]);
});

test("작업 공간 폴더 아래만 남긴다", () => {
  expect(buildTree(ENTRIES, "src/a/")).toEqual([{ name: "x.ts", path: "src/a/x.ts" }]);
});

test("마크다운과 바이너리 파일을 이름으로 가른다", () => {
  expect(isMarkdownPath(".claude/skills/a/SKILL.md")).toBe(true);
  expect(isMarkdownPath("docs/guide.MARKDOWN")).toBe(true);
  expect(isMarkdownPath("package.json")).toBe(false);
  expect(isBinaryPath("logo.PNG")).toBe(true);
  expect(isBinaryPath("README.md")).toBe(false);
});
