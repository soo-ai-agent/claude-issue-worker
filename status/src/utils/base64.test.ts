import { expect, test } from "vitest";

import { readBase64Text, makeBase64Text } from "./base64";

test("줄바꿈이 섞인 base64 에서 한글을 읽는다", (): void => {
  expect(readBase64Text("IyDsoJzrqqkK\n7ISk66qF\n")).toBe("# 제목\n설명");
});

test("한글을 base64 로 바꿨다가 되읽는다", (): void => {
  expect(readBase64Text(makeBase64Text("작업 공간 ✅"))).toBe("작업 공간 ✅");
});
