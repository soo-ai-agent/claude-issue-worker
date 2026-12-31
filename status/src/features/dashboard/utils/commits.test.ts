import type { CommitGroup } from "@/features/dashboard/utils/commits";
import { expect, test } from "vitest";

import { getBodyWithoutTask, findCommit, groupCommits, hasNoChangedLines, isBigCommit, getCommitsAround, findTaskNumberText, getCommitTypeLabel } from "./commits";
import type { Commit } from "@/types/github/commit";
import type { ChangedFile } from "@/types/changed-file";

function createCommit(sha: string, message: string): Commit {
  return {
    sha,
    html_url: `https://example.invalid/${sha}`,
    commit: { message, committer: { date: "2026-01-01T01:00:00Z" } },
  };
}

function createFile(filename: string, additions: number, deletions: number): ChangedFile {
  return { filename, additions, deletions, status: "modified" };
}

test("커밋 제목에서 종류를 읽고 모르는 type 은 type 없음으로 모은다", (): void => {
  expect(["feat:첫째", "fix(api): 둘째", "refactor!: 셋째", "wip: 넷째", "그냥 제목", "Feat: 대문자"].map(getCommitTypeLabel)).toEqual([
    "기능 추가",
    "버그 수정",
    "구조 개선",
    "type 없음",
    "type 없음",
    "type 없음",
  ]);
});

test("엔진이 정한 종류 순서로 묶고 묶음 안은 커밋한 순서를 지킨다", (): void => {
  const groups: CommitGroup[] = groupCommits([
    createCommit("a", "docs: 문서"),
    createCommit("b", "제목만"),
    createCommit("c", "fix: 하나"),
    createCommit("d", "feat: 기능"),
    createCommit("e", "fix: 둘"),
  ]);
  expect(groups.map((group: CommitGroup): (string | string[])[] => [group.label, group.entries.map((entry): string => `${entry.order}${entry.commit.sha}`)])).toEqual([
    ["기능 추가", ["4d"]],
    ["버그 수정", ["3c", "5e"]],
    ["문서", ["1a"]],
    ["type 없음", ["2b"]],
  ]);
});

test("본문의 할 일 줄을 읽는다", (): void => {
  expect(findTaskNumberText("feat: 제목\n\n본문\n\n할 일: 2/3")).toBe("2/3");
  expect(findTaskNumberText("feat: 제목\n\n할 일:  1/4 ")).toBe("1/4");
  expect(findTaskNumberText("feat: 할 일: 2/3 은 제목이 아니다")).toBeNull();
  expect(findTaskNumberText("feat: 제목")).toBeNull();
});

test("할 일 줄은 엔진과 같이 본문의 한 줄에서만 읽는다", (): void => {
  expect(findTaskNumberText("할 일: 1/2")).toBeNull();
  expect(findTaskNumberText("feat: 제목\n\n할 일:\n2/3")).toBeNull();
  expect(findTaskNumberText("feat: 제목\n\n할 일: 1 / 4")).toBeNull();
});

test("본문에서는 머리에 보인 할 일 줄만 빼고 다른 글은 남긴다", (): void => {
  expect(getBodyWithoutTask("feat: 제목\n\n할 일: 남은 것은 다음 커밋에서 정리\n\n할 일: 2/3")).toBe("할 일: 남은 것은 다음 커밋에서 정리");
  expect(getBodyWithoutTask("feat: 제목\n\n까닭\n\n할 일: 2/3\n\n덧붙임")).toBe("까닭\n\n덧붙임");
  expect(getBodyWithoutTask("feat: 제목\n\n할 일: 2/3")).toBe("");
  expect(getBodyWithoutTask("feat: 제목")).toBe("");
});

test("주소의 sha 는 짧은 꼴과 대문자도 받는다", (): void => {
  const commits: Commit[] = [createCommit("07fd5c38aa11", "1"), createCommit("2f1ae02bb22", "2")];
  expect(findCommit(commits, "2f1ae02bb22")).toBe(commits[1]);
  expect(findCommit(commits, "07fd5c3")).toBe(commits[0]);
  expect(findCommit(commits, "07FD5C38")).toBe(commits[0]);
  expect(findCommit(commits, "07fd5c")).toBeUndefined();
  expect(findCommit(commits, "fd5c38aa")).toBeUndefined();
});

test("patch 가 없고 바뀐 줄도 없는 파일을 가린다", (): void => {
  expect(
    hasNoChangedLines({
      filename: "b.js",
      previous_filename: "a.js",
      status: "renamed",
      additions: 0,
      deletions: 0,
    }),
  ).toBe(true);
  expect(
    hasNoChangedLines({
      filename: "logo.png",
      status: "added",
      additions: 0,
      deletions: 0,
      patch: "",
    }),
  ).toBe(false);
  expect(hasNoChangedLines(createFile("big.js", 5000, 0))).toBe(false);
});

test("문서를 뺀 코드 변경이 200줄을 넘으면 큰 커밋이다", (): void => {
  expect(isBigCommit([createFile("a.ts", 150, 50), createFile("README.md", 900, 0), createFile("b.TXT", 10, 10)])).toBe(false);
  expect(isBigCommit([createFile("a.ts", 150, 50), createFile("b.ts", 1, 0)])).toBe(true);
  expect(isBigCommit([])).toBe(false);
});

test("커밋한 순서로 이전과 다음 커밋을 찾는다", (): void => {
  const commits: Commit[] = [createCommit("a", "1"), createCommit("b", "2"), createCommit("c", "3")];
  expect(getCommitsAround(commits, "a")).toEqual({ previous: undefined, next: commits[1] });
  expect(getCommitsAround(commits, "b")).toEqual({ previous: commits[0], next: commits[2] });
  expect(getCommitsAround(commits, "c")).toEqual({ previous: commits[1], next: undefined });
  expect(getCommitsAround(commits, "x")).toEqual({});
});
