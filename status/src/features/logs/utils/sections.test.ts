import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import { describe, expect, it } from "vitest";
import { makeLogLines } from "@/features/logs/utils/logs";
import { splitSections, removeRemoteNotices } from "@/features/logs/utils/sections";

describe("removeRemoteNotices", (): void => {
  it("remote: 줄은 주소만 남기고 빈 줄과 안내 문구는 빼요", (): void => {
    const lines: LogLine[] = removeRemoteNotices(
      makeLogLines([
        "remote: ",
        "remote: Create a pull request for 'claude/issue-9' on GitHub by visiting:",
        "remote:      https://github.com/o/r/pull/new/claude/issue-9",
        "remote:",
        "To https://github.com/o/r",
      ]),
    );
    expect(lines.map((line: LogLine): (string | number)[] => [line.number, line.text])).toEqual([
      [3, "https://github.com/o/r/pull/new/claude/issue-9"],
      [5, "To https://github.com/o/r"],
    ]);
    expect(splitSections(lines).map((section: LogSection): string => section.title)).toEqual(["git 출력"]);
  });
});

describe("splitSections 단계", (): void => {
  it("── n/m 단계 줄은 다음 단계 줄까지 Claude 호출과 git 출력을 모두 담아요", (): void => {
    const sections: LogSection[] = splitSections(
      makeLogLines([
        "── 1/4 준비 — 작업 브랜치와 지시문",
        "노드: code (역할 없음)",
        "Switched to a new branch 'claude/issue-9'",
        "── 2/4 계획 — 무엇을 어떻게 고칠지 정해요",
        "→ Read  src/cart.js",
        "✅ 완료  (턴 4)",
        "── 3/4 구현 — Claude 가 코드를 고쳐요",
        "→ Edit  src/cart.js",
        "To https://github.com/o/r",
        "✅ 완료  (턴 9)",
        "── 4/4 올리기 — 남은 변경, push, PR",
        "PR #10 생성됨 (claude/issue-9 → main)",
      ]),
    );
    expect(sections.map((section: LogSection): (string | number)[] => [section.title, section.lines.length])).toEqual([
      ["1/4 준비 — 작업 브랜치와 지시문", 3],
      ["2/4 계획 — 무엇을 어떻게 고칠지 정해요", 3],
      ["3/4 구현 — Claude 가 코드를 고쳐요", 4],
      ["4/4 올리기 — 남은 변경, push, PR", 2],
    ]);
  });

  it("단계 줄이 없는 예전 일꾼 로그는 계획 다음 호출을 구현으로 불러요", (): void => {
    const sections: LogSection[] = splitSections(makeLogLines(["── 계획을 세워요", "→ Read  src/cart.js", "✅ 완료  (턴 4)", "→ Edit  src/cart.js", "✅ 완료  (턴 9)"]));
    expect(sections.map((section: LogSection): string => section.title)).toEqual(["계획을 세워요 · Claude 호출 1", "구현 · Claude 호출 2"]);
  });

  it("「✅ 완료」가 아닌 ✅ 줄(채점 결과 「✅ 통과」)은 Claude 호출로 세지 않아요", (): void => {
    const sections: LogSection[] = splitSections(makeLogLines(["Report: report.html", "## Eval", "", "✅ 통과", "", "| 기준 | 지금 |"]));
    expect(sections.map((section: LogSection): string => section.title)).toEqual(["진행"]);
  });

  it("단계 안의 VERDICT 보고서는 다음 단계 줄까지 따로 상자로 떼요", (): void => {
    const sections: LogSection[] = splitSections(
      makeLogLines([
        "── 2/3 검토 — Claude 가 바뀐 부분을 읽어요",
        "→ Read  src/cart.js",
        "✅ 완료  (턴 3)",
        "VERDICT: PASSED",
        "## 완료 기준별 결과",
        "── 3/3 판정 올리기 — 리뷰 코멘트, 다음 역할",
        "통과 — 지켜보기에게 넘겨요",
      ]),
    );
    expect(sections.map((section: LogSection): (string | number)[] => [section.title, section.lines.length])).toEqual([
      ["2/3 검토 — Claude 가 바뀐 부분을 읽어요", 3],
      ["보고서", 2],
      ["3/3 판정 올리기 — 리뷰 코멘트, 다음 역할", 2],
    ]);
  });
});
