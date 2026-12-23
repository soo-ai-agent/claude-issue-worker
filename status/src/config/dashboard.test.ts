import { describe, expect, it } from "vitest";

import { branchOfIssue, filesPath, filesPathOfIssueCode, issueNumberOfBranch } from "@/config/dashboard";

describe("filesPath", () => {
  it("기본 브랜치는 주소에 브랜치를 적지 않는다", () => {
    expect(filesPath(null)).toBe("/files");
    expect(filesPath(null, { path: "src/a b.ts" })).toBe("/files?path=src%2Fa+b.ts");
  });

  it("브랜치 이름의 / 와 특수 문자를 감싼다", () => {
    expect(filesPath("claude/issue-27")).toBe("/files?branch=claude%2Fissue-27");
    expect(new URLSearchParams(filesPath("a&b=c#d?e").split("?")[1]).get("branch")).toBe("a&b=c#d?e");
  });

  it("예전 이슈 「코드」 탭 주소의 값을 그대로 옮긴다", () => {
    const moved: string = filesPath(branchOfIssue(27), "?path=src/cart.js&view=impact&lines=3-5&scope=all");
    expect(moved).toBe("/files?branch=claude%2Fissue-27&path=src%2Fcart.js&view=impact&lines=3-5&scope=all");
    const query: URLSearchParams = new URLSearchParams(moved.split("?")[1]);
    expect(issueNumberOfBranch(query.get("branch") ?? "")).toBe(27);
    expect(query.get("path")).toBe("src/cart.js");
  });

  it("옮기는 주소에 섞여 온 branch 값은 버린다", () => {
    expect(filesPath("claude/issue-27", "?branch=main&path=a")).toBe("/files?branch=claude%2Fissue-27&path=a");
    expect(filesPath(null, "?branch=evil")).toBe("/files");
  });
});

describe("filesPathOfIssueCode", () => {
  it("예전 주소의 이슈 번호와 값을 옮긴다", () => {
    expect(filesPathOfIssueCode("27", "?path=a&lines=3-5")).toBe("/files?branch=claude%2Fissue-27&path=a&lines=3-5");
  });

  it("번호가 이슈 번호 모양이 아니면 기본 코드로 간다", () => {
    for (const bad of ["abc", "0", "-1", "1.5", "NaN", "", undefined]) {
      expect(filesPathOfIssueCode(bad, "")).toBe("/files");
    }
  });
});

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
