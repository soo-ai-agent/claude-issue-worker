import { describe, expect, it } from "vitest";

import { readLineHistory } from "@/features/editor/api/line-history";
import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import {
  makeChangesByLine,
  makeLineStamps,
  makeToneBySha,
} from "@/features/editor/utils/line-history";

const change = (sha: string, committedAt: string): LineChange => ({
  sha,
  title: "",
  committedAt,
  author: "",
  url: "",
});
const OLD = change("a", "2025-01-01T00:00:00Z");
const MID = change("b", "2025-06-01T00:00:00Z");
const NEW = change("c", "2026-01-01T00:00:00Z");
const RANGES: LineHistoryRange[] = [
  { startLine: 1, endLine: 2, change: OLD },
  { startLine: 3, endLine: 3, change: NEW },
  { startLine: 4, endLine: 4, change: MID },
];
const ORIGINAL = ["one", "two", "three", "four", ""];

describe("makeLineStamps", () => {
  it("고치지 않았으면 줄마다 제 기록을 붙이고, 파일 끝의 빈 줄에는 붙이지 않는다", () => {
    expect(makeLineStamps(ORIGINAL, makeChangesByLine(RANGES, ORIGINAL.length), ORIGINAL)).toEqual([
      OLD,
      OLD,
      NEW,
      MID,
      null,
    ]);
  });

  it("줄을 넣고 바꾸고 빼도 남은 줄의 기록은 제 줄을 따라간다", () => {
    const stamps = makeLineStamps(ORIGINAL, makeChangesByLine(RANGES, ORIGINAL.length), [
      "zero",
      "one",
      "TWO",
      "four",
      "",
    ]);
    expect(stamps).toEqual(["editing", OLD, "editing", MID, null]);
  });

  it("멀리 떨어진 두 곳을 고쳐도 그 사이의 줄은 제 기록을 지킨다", () => {
    const original = Array.from({ length: 5000 }, (_, index) => `줄${index}`);
    const current = original.map((text, index) =>
      index === 0 || index === 4998 ? `${text} 고침` : text,
    );
    const stamps = makeLineStamps(
      original,
      makeChangesByLine([{ startLine: 1, endLine: 5000, change: OLD }], original.length),
      current,
    );
    expect(stamps.filter((stamp) => stamp === "editing")).toHaveLength(2);
    expect([stamps[0], stamps[2500], stamps[4998]]).toEqual(["editing", OLD, "editing"]);
  });

  it("응답의 끝 줄이 터무니없이 커도 글의 줄 수까지만 채운다", () => {
    expect(makeChangesByLine([{ startLine: 2, endLine: 1_000_000_000, change: OLD }], 3)).toEqual([
      undefined,
      undefined,
      OLD,
      OLD,
    ]);
  });
});

describe("makeToneBySha", () => {
  it("가장 오래된 커밋이 0, 가장 최근 커밋이 4 다", () => {
    expect([...makeToneBySha(RANGES)]).toEqual([
      ["a", 0],
      ["c", 4],
      ["b", 2],
    ]);
  });
});

describe("readLineHistory", () => {
  const commit = {
    oid: "a".repeat(40),
    messageHeadline: "제목",
    committedDate: "2026-01-01T00:00:00Z",
    author: { name: "이름", user: { login: "soo" } },
  };

  it("모양이 맞는 구간만 담고, 커밋 주소는 sha 로 만든다", () => {
    const body = {
      data: {
        repository: {
          object: {
            blame: {
              ranges: [
                { startingLine: 1, endingLine: 2, commit },
                {
                  startingLine: 3,
                  endingLine: 3,
                  commit: { ...commit, oid: "javascript:alert(1)" },
                },
                { startingLine: 0, endingLine: 3, commit },
                {
                  startingLine: 4,
                  endingLine: 4,
                  commit: { ...commit, author: { name: "이름", user: null } },
                },
              ],
            },
          },
        },
      },
    };
    const ranges = readLineHistory(body);
    expect(ranges.map((range) => [range.startLine, range.change.author])).toEqual([
      [1, "soo"],
      [4, "이름"],
    ]);
    expect(ranges[0].change.url.endsWith(`/commit/${"a".repeat(40)}`)).toBe(true);
  });

  it("파일이 없으면 빈 목록이고, GraphQL 이 오류를 알리면 던진다", () => {
    expect(readLineHistory({ data: { repository: { object: null } } })).toEqual([]);
    expect(() => readLineHistory({ errors: [{ message: "Resource not accessible" }] })).toThrow();
  });
});
