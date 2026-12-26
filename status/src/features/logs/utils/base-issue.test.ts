import { expect, test } from "vitest";

import { issueNumberOfBranch } from "@/config/dashboard";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { PullRequest } from "@/types/github/pull-request";

import { baseIssueOf, createdPullOf, issueOfPullIn } from "./base-issue";

function header(target: string | null, issue: number | null): LogHeader {
  return { role: "test", runId: 1, attempt: 1, target: target, issue: issue, status: "success", started: "", finished: "", did: null };
}

test("기반 이슈는 이슈 대상, 보드의 PR, 머리말 issue 순서로 정한다", () => {
  const pull = (number: number, ref: string, repository: string = "o/r"): PullRequest =>
    ({ number: number, head: { ref: ref, repo: { full_name: repository } } }) as PullRequest;
  const issueOfPull = issueOfPullIn([pull(18, "claude/issue-17"), pull(20, "feature/x"), pull(21, "claude/issue-5", "stranger/r")], "O/r");
  // 머리말의 issue 가 대상이나 보드와 어긋나면 대상과 보드를 믿는다
  expect(baseIssueOf(header("pr#18", 3), { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(baseIssueOf(header("issue#5", 9), { kind: "issue", number: 5 }, issueOfPull)).toBe(5);
  expect(baseIssueOf(header("pr#99", 3), { kind: "pr", number: 99 }, issueOfPull)).toBe(3);
  // 포크의 브랜치 이름은 남이 정한다
  expect(baseIssueOf(null, { kind: "pr", number: 21 }, issueOfPull)).toBeNull();
  // 머리말이 없는 옛 로그도 보드의 열린 PR 로 이어진다
  expect(baseIssueOf(null, { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(baseIssueOf(null, { kind: "pr", number: 20 }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, { kind: "pr", number: 99 }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, { kind: "workspace", name: "demo", thread: null }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, null, issueOfPull)).toBeNull();
});

test("일꾼 브랜치와 일꾼 로그의 PR 생성 줄에서 이슈 번호를 읽는다", () => {
  expect(["claude/issue-17", "claude/issue-0", "claude/issue-007", "claude/issue-5abc", "x/claude/issue-5", "claude/issue-99999999999999999999999"]
    .map(issueNumberOfBranch)).toEqual([17, null, null, null, null, null]);
  expect(createdPullOf("# claude-log role=work\n준비\nPR #18 생성됨 (claude/issue-17 → main)\n끝")).toEqual({ pull: 18, issue: 17 });
  expect(createdPullOf("PR #18 생성됨 (feature/x → main)")).toBeNull();
  expect(createdPullOf("💬 PR #18 생성됨 (claude/issue-17 → main)")).toBeNull();
  expect(createdPullOf("기존 PR 갱신")).toBeNull();
});
