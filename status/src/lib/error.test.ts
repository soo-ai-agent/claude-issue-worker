import { expect, test } from "vitest";

import { getErrorMessage } from "./error";

import { ApiError } from "@/api/common/api-error";

test("GitHub 이 거절한 요청은 GitHub 이 보낸 이유를 보여 준다", () => {
  const error: ApiError = new ApiError(405, "PUT", "/pulls/3/merge", "Pull Request is not mergeable");
  expect(getErrorMessage(error)).toBe("GitHub 이 거절했어요 (405): Pull Request is not mergeable");
});
