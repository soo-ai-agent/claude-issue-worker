import { Text } from "@codemirror/state";
import { describe, expect, it } from "vitest";

import { rangeOfSelection } from "./selection";

const TEXT: Text = Text.of("one\ntwo\nthree\n".split("\n"));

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
    expect(rangeOfSelection(Text.empty, 0, 0)).toEqual({ start: 1, end: 1 });
  });
});
