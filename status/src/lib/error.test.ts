import { expect, test } from "vitest";

import { getErrorMessage, isRefusal } from "./error";

import { ApiError, InputError } from "@/api/common/api-error";

test("GitHub 이 거절한 요청은 GitHub 이 보낸 이유를 보여 준다", () => {
  const error: ApiError = new ApiError(405, "PUT", "/pulls/3/merge", "Pull Request is not mergeable");
  expect(getErrorMessage(error)).toBe("GitHub 이 거절했어요 (405): Pull Request is not mergeable");
});

test("보내기 전에 멈춘 값 오류는 그 문장을 그대로 보이고 토큰 탓으로 돌리지 않는다", () => {
  const error: InputError = new InputError("스킬 저장소 이름이 잘못됐어요: a/b/c.");
  expect(getErrorMessage(error)).toBe("스킬 저장소 이름이 잘못됐어요: a/b/c.");
  expect(isRefusal(error)).toBe(true);
});
