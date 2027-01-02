import { describe, expect, it } from "vitest";

import { EngineLabel } from "@/config/engine";
import { BlockKind, findCommitBlock, isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/shared";

const HEAD: string = "a".repeat(40);

function detail(
  over: {
    state?: string;
    labels?: string[];
    pr?: { state?: string; merged?: boolean; labels?: string[] } | null;
  } = {},
): IssueDetail {
  const pr = over.pr === undefined ? {} : over.pr;
  return {
    issue: {
      number: 7,
      state: over.state ?? "open",
      labels: (over.labels ?? []).map((name: string) => ({ name })),
    },
    pullRequest:
      pr === null
        ? null
        : {
            number: 8,
            state: pr.state ?? "open",
            merged_at: pr.merged === true ? "2026-01-01T00:00:00Z" : "",
            labels: (pr.labels ?? []).map((name: string) => ({ name })),
            head: { sha: HEAD, ref: "claude/issue-7" },
          },
    pullRequestComments: [],
  } as unknown as IssueDetail;
}

describe("findCommitBlock", (): void => {
  it("기본 브랜치(이슈 없음)는 그 사이 새 커밋이 올라왔을 때만 잠깐 막는다", (): void => {
    expect(findCommitBlock(null, HEAD, HEAD).kind).toBe(BlockKind.NONE);
    expect(findCommitBlock(null, "b".repeat(40), HEAD)).toMatchObject({ kind: BlockKind.TEMPORARY });
    expect(findCommitBlock(null, undefined, HEAD)).toMatchObject({ kind: BlockKind.TEMPORARY });
  });

  it("열린 이슈의 브랜치 머리가 화면과 같으면 올릴 수 있다", (): void => {
    expect(findCommitBlock(detail(), HEAD, HEAD).kind).toBe(BlockKind.NONE);
    expect(findCommitBlock(detail({ pr: null }), HEAD, HEAD).kind).toBe(BlockKind.NONE);
  });

  it("닫힌 이슈, 병합되거나 닫힌 PR, 없는 브랜치는 고치기부터 막는다", (): void => {
    expect(findCommitBlock(detail({ state: "closed" }), HEAD, HEAD)).toMatchObject({
      kind: BlockKind.LASTING,
      reason: expect.stringContaining("닫힌 이슈"),
    });
    expect(findCommitBlock(detail({ pr: { state: "closed", merged: true } }), HEAD, HEAD).reason).toContain("병합");
    expect(findCommitBlock(detail({ pr: { state: "closed" } }), HEAD, HEAD).reason).toContain("닫혀");
    expect(findCommitBlock(detail({ pr: null }), "", "HEAD")).toMatchObject({
      kind: BlockKind.LASTING,
      reason: expect.stringContaining("아직 이 이슈의 작업 브랜치가 없어요"),
    });
    expect(findCommitBlock(detail(), "", HEAD).reason).toContain("지워져서");
  });

  it("Claude 가 그 브랜치에서 도는 중이거나 화면이 옛 커밋이면 올리기만 기다리게 한다", (): void => {
    expect(findCommitBlock(detail(), undefined, HEAD)).toMatchObject({ kind: BlockKind.TEMPORARY });
    expect(findCommitBlock(detail({ labels: [EngineLabel.WORKING] }), HEAD, HEAD)).toMatchObject({
      kind: BlockKind.TEMPORARY,
      reason: expect.stringContaining("작업하는 중"),
    });
    for (const label of [EngineLabel.TESTING, EngineLabel.REVIEWING, EngineLabel.FIXING]) {
      expect(findCommitBlock(detail({ pr: { labels: [label] } }), HEAD, HEAD)).toMatchObject({
        kind: BlockKind.TEMPORARY,
      });
    }
    expect(findCommitBlock(detail({ pr: { labels: [EngineLabel.PASSED] } }), HEAD, HEAD).kind).toBe(BlockKind.NONE);
    expect(findCommitBlock(detail(), "b".repeat(40), HEAD).reason).toContain("그 사이 새 커밋");
  });
});

describe("isUnchecked", (): void => {
  it("내가 올린 커밋이 맨 앞이고 리뷰어가 그 커밋을 보지 않았으면 검사 전이다", (): void => {
    expect(isUnchecked(HEAD, HEAD, "")).toBe(true);
    expect(isUnchecked(HEAD, HEAD, "b".repeat(40))).toBe(true);
  });

  it("그 뒤 다른 커밋이 올라왔거나 리뷰어가 그 커밋을 봤으면 알리지 않는다", (): void => {
    expect(isUnchecked("", HEAD, "")).toBe(false);
    expect(isUnchecked("c".repeat(40), HEAD, "")).toBe(false);
    expect(isUnchecked(HEAD, HEAD, HEAD)).toBe(false);
  });
});
