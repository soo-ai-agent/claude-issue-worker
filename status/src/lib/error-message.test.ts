import { expect, test } from "vitest";

import { getErrorMessage, isNoAccess, isNotFound, isRefusal, isServerFailure } from "./error-message";

import { ApiError, InputError } from "@/lib/api-error";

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

test("GitHub 쪽 실패(5xx)는 읽기와 쓰기에 다 맞는 문장을 쓰고 토큰 탓으로 돌리지 않는다", () => {
  const error: ApiError = new ApiError(502, "PATCH", "/issues/29");
  expect(getErrorMessage(error)).toBe("GitHub 이 요청을 처리하지 못했어요 (502). 잠시 뒤 다시 해 주세요.");
  expect(isServerFailure(error)).toBe(true);
  expect(isServerFailure(new ApiError(401, "GET", ""))).toBe(false);
  expect(isServerFailure(new ApiError(404, "GET", "/issues/9"))).toBe(false);
  expect(isServerFailure(new ApiError(422, "POST", "/issues"))).toBe(false);
  expect(isServerFailure(new ApiError(0, "GET", ""))).toBe(false);
  expect(isServerFailure(new Error("다른 오류"))).toBe(false);
});
