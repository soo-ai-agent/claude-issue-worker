import { isValidElement } from "react";
import { describe, expect, it } from "vitest";

import { inlineParts } from "./chat-text";

describe("inlineParts", () => {
  it("코드와 굵은 글을 요소로, 나머지는 글로 둔다", () => {
    const parts = inlineParts("**규칙** 은 `src/cart.js` 에 <b>없어요</b>");
    expect(parts.map((part) => (isValidElement(part) ? part.type : part))).toEqual(["strong", " 은 ", "code", " 에 <b>없어요</b>"]);
  });

  it("짝이 없는 기호는 글로 둔다", () => {
    expect(inlineParts("2 ** 3 과 `열림")).toEqual(["2 ** 3 과 `열림"]);
  });
});
