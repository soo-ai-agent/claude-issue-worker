import { describe, expect, it } from "vitest";

import { makeLineDiff, type DiffRow, type LineDiff } from "@/features/editor/utils/line-diff";

const texts = (rows: readonly DiffRow[]): string[] => rows.map((row: DiffRow): string => row.text);

describe("makeLineDiff", (): void => {
  it("바뀐 줄이 없으면 비어 있다", (): void => {
    expect(makeLineDiff("a\nb\n", "a\nb\n")).toEqual({ rows: [], added: 0, removed: 0 });
    expect(makeLineDiff("", "")).toEqual({ rows: [], added: 0, removed: 0 });
  });

  it("고친 줄을 뺀 줄과 더한 줄로 보여 주고 고친 뒤의 줄 번호를 붙인다", (): void => {
    const diff: LineDiff = makeLineDiff("a\nb\nc\n", "a\nB\nc\n");
    expect(diff.rows).toEqual([
      { kind: "hunk", text: "@@ 원본 1번째 줄 · 고친 뒤 1번째 줄 @@", lineNumber: "" },
      { kind: "ctx", text: " a", lineNumber: "1" },
      { kind: "del", text: "-b", lineNumber: "" },
      { kind: "add", text: "+B", lineNumber: "2" },
      { kind: "ctx", text: " c", lineNumber: "3" },
    ]);
    expect([diff.added, diff.removed]).toEqual([1, 1]);
  });

  it("바뀐 곳 앞뒤 세 줄만 남기고 떨어진 곳은 구간을 나눈다", (): void => {
    const before: string = Array.from({ length: 20 }, (_: unknown, index: number): string => `줄${index + 1}`).join("\n");
    const after: string = before.replace("줄2\n", "줄2\n새 줄\n").replace("줄18", "열여덟");
    expect(texts(makeLineDiff(before, after).rows)).toEqual([
      "@@ 원본 1번째 줄 · 고친 뒤 1번째 줄 @@",
      " 줄1",
      " 줄2",
      "+새 줄",
      " 줄3",
      " 줄4",
      " 줄5",
      "@@ 원본 15번째 줄 · 고친 뒤 16번째 줄 @@",
      " 줄15",
      " 줄16",
      " 줄17",
      "-줄18",
      "+열여덟",
      " 줄19",
      " 줄20",
    ]);
  });

  it("빈 파일에 쓰거나 다 지운 것도 센다", (): void => {
    expect(texts(makeLineDiff("", "a\nb").rows)).toEqual(["@@ 원본 1번째 줄 · 고친 뒤 1번째 줄 @@", "+a", "+b"]);
    expect(makeLineDiff("a\nb\n", "")).toMatchObject({ added: 0, removed: 2 });
  });

  it("큰 파일의 멀리 떨어진 두 곳을 고쳐도 그 두 줄만 바뀐 것으로 본다", (): void => {
    const lines: string[] = Array.from({ length: 5000 }, (_: unknown, index: number): string => `줄${index}`);
    const after: string[] = lines.map((text: string, index: number): string => (index === 0 || index === 4998 ? `${text}!` : text));
    expect(makeLineDiff(lines.join("\n"), after.join("\n"))).toMatchObject({
      added: 2,
      removed: 2,
    });
  });

  it("가운데가 아주 크면 줄을 맞추지 않고 모두 빼고 모두 더한 것으로 보여 준다", (): void => {
    const before: string = Array.from({ length: 2100 }, (_: unknown, index: number): string => `a${index}`).join("\n");
    const after: string = Array.from({ length: 2100 }, (_: unknown, index: number): string => `b${index}`).join("\n");
    expect(makeLineDiff(before, after)).toMatchObject({ added: 2100, removed: 2100 });
  });
});
