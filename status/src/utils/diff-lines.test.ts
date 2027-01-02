import { expect, test } from "vitest";

import { readAddedLines, getDiffLineKind, rehypeDiffLines, type HastNode } from "./diff-lines";

test("줄 머리로 더한 줄, 뺀 줄, 위치 줄을 가른다", (): void => {
  expect(["@@ -1 +1 @@", "+a", "-b", " c", ""].map(getDiffLineKind)).toEqual(["hunk", "add", "del", "ctx", "ctx"]);
});

test("diff 묶음만 줄마다 나누고 글은 그대로 둔다", (): void => {
  const code = (name: string): HastNode => ({
    type: "element",
    tagName: "code",
    properties: { className: [name] },
    children: [{ type: "text", value: "+a\n-b\n c\n" }],
  });
  const [diff, plain, inline]: HastNode[] = [code("language-diff"), code("language-js"), code("language-diff")];
  const tree: HastNode = {
    type: "root",
    children: [{ type: "element", tagName: "pre", children: [diff] }, plain, { type: "element", tagName: "p", children: [inline] }],
  };
  rehypeDiffLines()(tree);
  expect(diff.children).toEqual([
    { type: "element", tagName: "span", properties: { "data-diff": "add" }, children: [{ type: "text", value: "+a\n" }] },
    { type: "element", tagName: "span", properties: { "data-diff": "del" }, children: [{ type: "text", value: "-b\n" }] },
    { type: "element", tagName: "span", properties: { "data-diff": "ctx" }, children: [{ type: "text", value: " c\n" }] },
  ]);
  expect(plain.children).toEqual([{ type: "text", value: "+a\n-b\n c\n" }]);
  expect(inline.children).toEqual([{ type: "text", value: "+a\n-b\n c\n" }]);
});

const PATCH: string = ["@@ -1,3 +1,4 @@", " const a = 1;", "-const b = 2;", "+const b = 3;", "+const c = 4;", " export { a };", "@@ -20,2 +21,3 @@", " x", "+y", "\\ No newline at end of file"].join(
  "\n",
);

test("patch 에서 더한 줄의 번호만 바뀐 뒤 파일 기준으로 모은다", (): void => {
  expect([...readAddedLines(PATCH)]).toEqual([2, 3, 22]);
  expect([...readAddedLines("")]).toEqual([]);
});
