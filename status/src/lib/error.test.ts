import { expect, test } from "vitest";

import { getErrorMessage, isNoAccess, isNotFound, isRefusal } from "./error";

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

test("없는 대상(404)과 권한 없음(403, 404)을 가려낸다", () => {
  expect(isNotFound(new ApiError(404, "GET", "/contents/a"))).toBe(true);
  expect(isNotFound(new ApiError(403, "GET", "/contents/a"))).toBe(false);
  expect(isNotFound(new Error("다른 오류"))).toBe(false);
  expect(isNotFound(null)).toBe(false);
  expect(isNoAccess(new ApiError(403, "PUT", "/contents/a"))).toBe(true);
  expect(isNoAccess(new ApiError(404, "PUT", "/contents/a"))).toBe(true);
  expect(isNoAccess(new ApiError(403, "PUT", "/contents/a", "API rate limit exceeded"))).toBe(false);
  expect(isNoAccess(new ApiError(422, "PUT", "/contents/a"))).toBe(false);
});
