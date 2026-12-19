import { isValidElement } from "react";
import { describe, expect, it } from "vitest";

import { inlineParts, linkTarget } from "./chat-text";

describe("inlineParts", () => {
  it("코드와 굵은 글을 요소로, 나머지는 글로 둔다", () => {
    const parts = inlineParts("**규칙** 은 `src/cart.js` 에 <b>없어요</b>");
    expect(parts.map((part) => (isValidElement(part) ? part.type : part))).toEqual(["strong", " 은 ", "code", " 에 <b>없어요</b>"]);
  });

  it("짝이 없는 기호는 글로 둔다", () => {
    expect(inlineParts("2 ** 3 과 `열림")).toEqual(["2 ** 3 과 `열림"]);
  });
});

describe("linkTarget", () => {
  it("상대 링크는 저장소 파일로, 문서 안 링크와 javascript: 는 열지 않는다", () => {
    expect(linkTarget("https://github.com/o/r/issues/12")).toBe("https://github.com/o/r/issues/12");
    expect(linkTarget("src/cart.js")).toMatch(/^https:\/\/github\.com\/.+\/blob\/HEAD\/src\/cart\.js$/);
    expect(linkTarget("#user-content-fn-1")).toBeNull();
    expect(linkTarget("javascript:alert(1)")).toBeNull();
  });
});
