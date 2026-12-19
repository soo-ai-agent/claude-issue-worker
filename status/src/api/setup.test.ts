import { expect, test } from "vitest";

import { descriptionOf } from "./setup";

test("한 줄과 여러 줄 description 을 읽는다", () => {
  expect(descriptionOf("---\nname: a\ndescription: \"짧은 설명\"\n---\n본문")).toBe("짧은 설명");
  expect(descriptionOf("---\nname: a\ndescription: >\n  첫 줄\n  둘째 줄\nlicense: MIT\n---\n")).toBe("첫 줄 둘째 줄");
  expect(descriptionOf("---\nname: a\ndescription: >-\n  첫 줄\n  둘째 줄\n---\n")).toBe("첫 줄 둘째 줄");
  expect(descriptionOf("# 머리말 없음")).toBe("");
});
