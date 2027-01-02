import { expect, test } from "vitest";

import { buildTree } from "./file-tree";

const ENTRIES = [
  { path: "README.md", type: "blob" },
  { path: "src", type: "tree" },
  { path: "src/b.ts", type: "blob" },
  { path: "src/a", type: "tree" },
  { path: "src/a/x.ts", type: "blob" },
];

test("폴더를 먼저, 이름 순서로 나무를 만든다", (): void => {
  expect(buildTree(ENTRIES, "")).toEqual([
    {
      name: "src",
      path: "src",
      isFolder: true,
      children: [
        { name: "a", path: "src/a", isFolder: true, children: [{ name: "x.ts", path: "src/a/x.ts", isFolder: false, children: [] }] },
        { name: "b.ts", path: "src/b.ts", isFolder: false, children: [] },
      ],
    },
    { name: "README.md", path: "README.md", isFolder: false, children: [] },
  ]);
});

test("고른 폴더 아래만 남긴다", (): void => {
  expect(buildTree(ENTRIES, "src/a/")).toEqual([{ name: "x.ts", path: "src/a/x.ts", isFolder: false, children: [] }]);
});
