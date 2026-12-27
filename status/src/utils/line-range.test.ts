import { expect, test } from "vitest";

import { parseRangeParam, getRangeLabel, getRangeParam } from "./line-range";

test("줄 범위를 사람이 읽는 꼴로 적는다", () => {
  expect(getRangeLabel({ start: 3, end: 3 })).toBe("3번째 줄");
  expect(getRangeLabel({ start: 3, end: 8 })).toBe("3~8번째 줄");
});

test("줄 범위를 주소의 글자로 적고 다시 읽는다", () => {
  expect(getRangeParam({ start: 3, end: 3 })).toBe("3");
  expect(getRangeParam({ start: 3, end: 8 })).toBe("3-8");
  expect(parseRangeParam("3-8")).toEqual({ start: 3, end: 8 });
  expect(parseRangeParam("3")).toEqual({ start: 3, end: 3 });
});

test("숫자가 아니거나 거꾸로면 읽지 않는다", () => {
  expect(["8-3", "0", "a", "", null, "3-"].map(parseRangeParam)).toEqual([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
});
