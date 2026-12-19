import { expect, test } from "vitest";

import { imageSource, linkTarget } from "./link-target";

test("상대 링크는 저장소 파일로, 문서 안 링크와 javascript: 는 열지 않는다", () => {
  expect(linkTarget("https://github.com/o/r/issues/12")).toBe("https://github.com/o/r/issues/12");
  expect(linkTarget("src/cart.js")).toMatch(/^https:\/\/github\.com\/.+\/blob\/HEAD\/src\/cart\.js$/);
  expect(linkTarget("#user-content-fn-1")).toBeNull();
  expect(linkTarget("javascript:alert(1)")).toBeNull();
});

test("주소로 읽을 수 없는 링크는 던지지 않고 열지 않는다", () => {
  expect(linkTarget("http://[bad")).toBeNull();
});

test("그림은 GitHub 에 올린 것만 받는다", () => {
  expect(imageSource("https://github.com/user-attachments/assets/a")).toBe("https://github.com/user-attachments/assets/a");
  expect(imageSource("https://private-user-images.githubusercontent.com/1/a.png")).not.toBeNull();
  expect(imageSource("docs/a.png")).toMatch(/^https:\/\/github\.com\/.+\/raw\/HEAD\/docs\/a\.png$/);
  expect(imageSource("https://attacker.example/p.gif")).toBeNull();
  expect(imageSource("http://github.com/a.png")).toBeNull();
  expect(imageSource("https://github.com.attacker.example/a.png")).toBeNull();
});
