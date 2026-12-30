import { expect, test } from "vitest";

import { canTokenHelp, getErrorMessage, isNoAccess, isNotFound, isRefusal } from "./error-message";

import { ApiError, InputError } from "@/lib/api-error";

test("GitHub 이 거절한 요청은 GitHub 이 보낸 이유를 보여 준다", () => {
  const error = new ApiError(405, "PUT", "/pulls/3/merge", "Pull Request is not mergeable");
  expect(getErrorMessage(error)).toBe("GitHub 이 거절했어요 (405): Pull Request is not mergeable");
});

test("보내기 전에 멈춘 값 오류는 그 문장을 그대로 보이고 토큰 탓으로 돌리지 않는다", () => {
  const error = new InputError("스킬 저장소 이름이 잘못됐어요: a/b/c.");
  expect(getErrorMessage(error)).toBe("스킬 저장소 이름이 잘못됐어요: a/b/c.");
  expect(isRefusal(error)).toBe(true);
  expect(canTokenHelp(error)).toBe(false);
});

test("토큰 탓일 수 있는 실패는 까닭마다 다른 문장과 다음에 할 일을 알린다", () => {
  expect(getErrorMessage(new ApiError(401, "GET", ""))).toBe(
    "토큰이 끝났거나 맞지 않아요. 새 토큰을 넣어 주세요.",
  );
  expect(getErrorMessage(new ApiError(403, "PUT", "/contents/a"))).toBe(
    "토큰에 이 일을 할 권한이 없어요 (403). 토큰 화면의 「토큰에 담는 권한」을 확인해 주세요.",
  );
  expect(getErrorMessage(new ApiError(404, "GET", "/issues/9"))).toBe(
    "찾지 못했어요 (404). 지워졌거나 토큰이 이 저장소를 볼 수 없어요.",
  );
});

test("요청 한도에 닿으면 풀리는 시각을 알리고, 시각을 모르면 길게 걸릴 수 있다고 알린다", () => {
  // 오늘 안의 시각은 날짜 없이 시각만 적는다
  const resetTime = new Date();
  resetTime.setHours(23, 5, 0, 0);
  const reason = "API rate limit exceeded";
  const error = new ApiError(403, "GET", "/issues", reason, resetTime.toISOString());
  expect(getErrorMessage(error)).toBe(
    "GitHub 요청 한도에 닿았어요. 23:05 에 풀려요. 그 뒤에 다시 해 주세요.",
  );
  expect(getErrorMessage(new ApiError(429, "GET", "/issues"))).toBe(
    "GitHub 요청 한도에 닿았어요. 잠시 뒤 다시 해 주세요. 길게는 한 시간 걸려요.",
  );
});

test("요청 한도가 해를 넘겨 풀리면 날짜와 시각을 다 적는다", () => {
  const nextYear = new Date().getFullYear() + 1;
  const resetTime = new Date(nextYear, 0, 1, 0, 5);
  const reason = "API rate limit exceeded";
  const error = new ApiError(403, "GET", "/issues", reason, resetTime.toISOString());
  expect(getErrorMessage(error)).toBe(
    `GitHub 요청 한도에 닿았어요. ${nextYear}년 1월 1일 00:05 에 풀려요. 그 뒤에 다시 해 주세요.`,
  );
});

test("없는 대상(404)과 권한 없음(403, 404)을 가려낸다", () => {
  expect(isNotFound(new ApiError(404, "GET", "/contents/a"))).toBe(true);
  expect(isNotFound(new ApiError(403, "GET", "/contents/a"))).toBe(false);
  expect(isNotFound(new Error("다른 오류"))).toBe(false);
  expect(isNotFound(null)).toBe(false);
  expect(isNoAccess(new ApiError(403, "PUT", "/contents/a"))).toBe(true);
  expect(isNoAccess(new ApiError(404, "PUT", "/contents/a"))).toBe(true);
  expect(isNoAccess(new ApiError(403, "PUT", "/contents/a", "API rate limit exceeded"))).toBe(
    false,
  );
  expect(isNoAccess(new ApiError(422, "PUT", "/contents/a"))).toBe(false);
});

test("GitHub 쪽 실패(5xx)는 읽기와 쓰기에 다 맞는 문장을 쓰고 토큰 탓으로 돌리지 않는다", () => {
  const error = new ApiError(502, "PATCH", "/issues/29");
  expect(getErrorMessage(error)).toBe(
    "GitHub 이 요청을 처리하지 못했어요 (502). 잠시 뒤 다시 해 주세요.",
  );
  expect(canTokenHelp(error)).toBe(false);
});

test("토큰을 받지 않았거나 권한이 모자랄 때만 토큰을 다시 넣으라고 한다", () => {
  expect(canTokenHelp(new ApiError(401, "GET", ""))).toBe(true);
  expect(canTokenHelp(new ApiError(403, "PUT", "/contents/a"))).toBe(true);
  expect(canTokenHelp(new ApiError(404, "GET", "/issues/9"))).toBe(true);
  // 네트워크가 끊겼거나, 한도에 닿았거나, 값이 틀렸거나, 화면을 그리다 난 오류는 토큰과 상관없다
  expect(canTokenHelp(new ApiError(0, "GET", ""))).toBe(false);
  expect(canTokenHelp(new ApiError(403, "GET", "/issues", "API rate limit exceeded"))).toBe(false);
  expect(canTokenHelp(new ApiError(422, "POST", "/issues"))).toBe(false);
  expect(canTokenHelp(new Error("다른 오류"))).toBe(false);
});
