import { afterEach, expect, test, vi } from "vitest";

import { ApiError } from "@/lib/api-error";

import { api } from "./api-client";

vi.mock("@/lib/token", () => ({ loadToken: (): string => "token" }));

afterEach((): void => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function getFailure(headers: Record<string, string>): Promise<ApiError> {
  vi.stubGlobal("fetch", (): Promise<Response> => Promise.resolve(new Response("{}", { status: 403, headers })));
  try {
    await api.get("/issues");
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
  }
  throw new Error("ApiError 를 던지지 않았어요");
}

test("한 시간 한도를 다 썼으면 한도가 풀리는 시각을 오류에 남긴다", async (): Promise<void> => {
  const error: ApiError = await getFailure({
    "x-ratelimit-remaining": "0",
    "x-ratelimit-reset": "1798606800",
  });
  expect(error.resetAt).toBe("2026-12-30T05:00:00.000Z");
});

test("짧은 동안 너무 많이 보내 막혔으면 기다릴 초만큼 뒤의 시각을 남긴다", async (): Promise<void> => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-30T05:00:00Z"));
  const error: ApiError = await getFailure({ "x-ratelimit-remaining": "4000", "retry-after": "60" });
  expect(error.resetAt).toBe("2026-12-30T05:01:00.000Z");
});

test("한도가 남았거나 헤더의 값이 수가 아니면 시각을 남기지 않는다", async (): Promise<void> => {
  // 한도가 남아 있을 때의 x-ratelimit-reset 은 한도가 풀리는 시각이 아니다
  const allowed: ApiError = await getFailure({
    "x-ratelimit-remaining": "12",
    "x-ratelimit-reset": "1798606800",
  });
  expect(allowed.resetAt).toBeNull();
  const broken: ApiError = await getFailure({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "soon" });
  expect(broken.resetAt).toBeNull();
});
