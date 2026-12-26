import { expect, it } from "vitest";

import { shortenRef } from "./short-ref";

it("커밋 sha 는 앞 7자리로 줄이고 브랜치나 태그 이름은 그대로 둔다", () => {
  expect(shortenRef("0123456789abcdef0123456789abcdef01234567")).toBe("0123456");
  expect(shortenRef("main")).toBe("main");
});
