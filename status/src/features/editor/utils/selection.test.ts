import { describe, expect, it } from "vitest";

import { rangeOfSelection, selectionOfRange } from "./selection";

const TEXT: string = "one\ntwo\nthree\n";

describe("rangeOfSelection", () => {
  it("고른 글이 없으면 커서가 있는 줄이다", () => {
    expect(rangeOfSelection(TEXT, 0, 0)).toEqual({ start: 1, end: 1 });
    expect(rangeOfSelection(TEXT, 5, 5)).toEqual({ start: 2, end: 2 });
  });

  it("여러 줄에 걸쳐 고르면 첫 줄부터 끝 줄까지다", () => {
    expect(rangeOfSelection(TEXT, 1, 9)).toEqual({ start: 1, end: 3 });
  });

  it("줄 머리에서 끝난 선택은 그 줄을 넣지 않는다", () => {
    expect(rangeOfSelection(TEXT, 0, 8)).toEqual({ start: 1, end: 2 });
    expect(rangeOfSelection(TEXT, 4, 8)).toEqual({ start: 2, end: 2 });
  });

  it("파일 끝의 줄바꿈 뒤 빈 줄은 마지막 줄로 친다", () => {
    expect(rangeOfSelection(TEXT, 14, 14)).toEqual({ start: 3, end: 3 });
    expect(rangeOfSelection(TEXT, 0, 14)).toEqual({ start: 1, end: 3 });
    expect(rangeOfSelection("", 0, 0)).toEqual({ start: 1, end: 1 });
  });
});

describe("selectionOfRange", () => {
  it("줄 범위의 첫 글자부터 끝 글자까지를 돌려준다", () => {
    expect(selectionOfRange(TEXT, { start: 1, end: 1 })).toEqual([0, 3]);
    expect(selectionOfRange(TEXT, { start: 2, end: 3 })).toEqual([4, 13]);
  });

  it("되돌리면 같은 줄 범위다", () => {
    const [start, end] = selectionOfRange(TEXT, { start: 2, end: 3 }) ?? [0, 0];
    expect(rangeOfSelection(TEXT, start, end)).toEqual({ start: 2, end: 3 });
  });

  it("없는 줄이면 null 이다", () => {
    expect(selectionOfRange("one", { start: 2, end: 2 })).toBeNull();
  });
});
