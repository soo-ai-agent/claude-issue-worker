import { expect, test } from "vitest";

import { findIssueNumber } from "@/config/dashboard";

import { findBaseIssue, findCreatedPull, makeIssueFinder } from "./base-issue";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { PullRequest } from "@/types/github/pull-request";

function header(target: string | null, issue: number | null): LogHeader {
  return {
    role: "test",
    runId: 1,
    attempt: 1,
    target,
    issue,
    status: "success",
    started: "",
    finished: "",
    doneText: null,
  };
}

test("기반 이슈는 이슈 대상, 보드의 PR, 머리말 issue 순서로 정한다", (): void => {
  const pull = (number: number, ref: string, repository: string = "o/r"): PullRequest => ({ number, head: { ref, repo: { full_name: repository } } }) as PullRequest;
  const issueOfPull: IssueOfPull = makeIssueFinder([pull(18, "claude/issue-17"), pull(20, "feature/x"), pull(21, "claude/issue-5", "stranger/r")], "O/r");
  expect(findBaseIssue(header("pr#18", 3), { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(findBaseIssue(header("issue#5", 9), { kind: "issue", number: 5 }, issueOfPull)).toBe(5);
  expect(findBaseIssue(header("pr#99", 3), { kind: "pr", number: 99 }, issueOfPull)).toBe(3);
  expect(findBaseIssue(null, { kind: "pr", number: 21 }, issueOfPull)).toBeNull();
  expect(findBaseIssue(null, { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(findBaseIssue(null, { kind: "pr", number: 20 }, issueOfPull)).toBeNull();
  expect(findBaseIssue(null, { kind: "pr", number: 99 }, issueOfPull)).toBeNull();
  expect(findBaseIssue(null, { kind: "workspace", name: "demo", thread: null }, issueOfPull)).toBeNull();
  expect(findBaseIssue(null, null, issueOfPull)).toBeNull();
});

test("일꾼 브랜치와 일꾼 로그의 PR 생성 줄에서 이슈 번호를 읽는다", (): void => {
  expect(["claude/issue-17", "claude/issue-0", "claude/issue-007", "claude/issue-5abc", "x/claude/issue-5", "claude/issue-99999999999999999999999"].map(findIssueNumber)).toEqual([
    17,
    null,
    null,
    null,
    null,
    null,
  ]);
  expect(findCreatedPull("# claude-log role=work\n준비\nPR #18 생성됨 (claude/issue-17 → main)\n끝")).toEqual({ pull: 18, issue: 17 });
  expect(findCreatedPull("PR #18 생성됨 (feature/x → main)")).toBeNull();
  expect(findCreatedPull("💬 PR #18 생성됨 (claude/issue-17 → main)")).toBeNull();
  expect(findCreatedPull("기존 PR 갱신")).toBeNull();
});
