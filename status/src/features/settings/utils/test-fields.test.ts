import { expect, test } from "vitest";

import { requiredProblem, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";

test("꼭 적어야 하는 두 칸은 비었거나 띄어쓰기뿐이면 고칠 말을, 적혀 있으면 null 을 낸다", () => {
  expect(requiredProblem("")).toContain("비워 둘 수 없어요");
  expect(requiredProblem("  ")).not.toBeNull();
  expect(requiredProblem("npm test")).toBeNull();
  expect(TEST_COMMAND_FIELDS.map((field) => field.check)).toEqual([requiredProblem, requiredProblem]);
});
