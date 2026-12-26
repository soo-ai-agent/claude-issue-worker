import { describe, expect, it } from "vitest";

import { branchOfIssue, issueNumberOfBranch } from "@/config/dashboard";

describe("브랜치 이름과 이슈 번호", () => {
  it("서로 오간다", () => {
    expect(issueNumberOfBranch(branchOfIssue(27))).toBe(27);
  });

  it("이슈의 작업 브랜치 모양이 아니면 null", () => {
    for (const branch of ["main", "claude/issue-0", "claude/issue-NaN", "claude/issue-27/x", "x/claude/issue-27", "claude/issue-27 "]) {
      expect(issueNumberOfBranch(branch)).toBeNull();
    }
  });
});
