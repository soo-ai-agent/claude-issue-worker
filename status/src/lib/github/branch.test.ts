import { expect, test } from "vitest";

import { readPullRequest, type PullRequestResponse } from "./branch";

test("GitHub 이 병합할 수 있는지 아직 계산하지 않은 PR 은 충돌로 보지 않고, 지운 포크의 저장소 이름은 비운다", (): void => {
  const response = { merged_at: null, mergeable: null, head: { ref: "fix", sha: "abc", repo: null } } as PullRequestResponse;
  expect(readPullRequest(response)).toEqual({ merged_at: "", hasConflict: false, head: { ref: "fix", sha: "abc", repo: { full_name: "" } } });
  expect(readPullRequest({ ...response, mergeable: false }).hasConflict).toBe(true);
});
