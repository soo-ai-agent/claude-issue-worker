import { expect, test } from "vitest";

import { readAddedLines, getDiffLineKind, rehypeDiffLines } from "./diff-lines";

test("줄 머리로 더한 줄, 뺀 줄, 위치 줄을 가른다", () => {
  expect(["@@ -1 +1 @@", "+a", "-b", " c", ""].map(getDiffLineKind)).toEqual([
    "hunk",
    "add",
    "del",
    undefined,
    undefined,
  ]);
});

test("diff 묶음만 줄마다 나누고 글은 그대로 둔다", () => {
  const code = (name: string) => ({
    type: "element",
    tagName: "code",
    properties: { className: [name] },
    children: [{ type: "text", value: "+a\n-b\n c\n" }],
  });
  const tree = {
    type: "root",
    children: [
      { type: "element", tagName: "pre", children: [code("language-diff")] },
      code("language-js"),
      { type: "element", tagName: "p", children: [code("language-diff")] },
    ],
  };
  rehypeDiffLines()(tree);
  const [diff, plain, inline] = [
    tree.children[0].children![0],
    tree.children[1],
    tree.children[2].children![0],
  ] as ReturnType<typeof code>[];
  expect(
    diff.children.map((line: any) => [line.properties["data-diff"], line.children[0].value]),
  ).toEqual([
    ["add", "+a\n"],
    ["del", "-b\n"],
    ["ctx", " c\n"],
  ]);
  expect(plain.children).toEqual([{ type: "text", value: "+a\n-b\n c\n" }]);
  expect(inline.children).toEqual([{ type: "text", value: "+a\n-b\n c\n" }]);
});

const PATCH = [
  "@@ -1,3 +1,4 @@",
  " const a = 1;",
  "-const b = 2;",
  "+const b = 3;",
  "+const c = 4;",
  " export { a };",
  "@@ -20,2 +21,3 @@",
  " x",
  "+y",
  "\\ No newline at end of file",
].join("\n");

test("patch 에서 더한 줄의 번호만 바뀐 뒤 파일 기준으로 모은다", () => {
  expect([...readAddedLines(PATCH)]).toEqual([2, 3, 22]);
  expect([...readAddedLines(undefined)]).toEqual([]);
});
