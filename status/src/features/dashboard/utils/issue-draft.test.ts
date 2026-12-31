import { describe, expect, it } from "vitest";

import { removeDraftFromReply, findDraftInReply, removeAttachments, addCurrentDraft, addIssueList, makeIssueList } from "./issue-draft";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { Issue } from "@/types/github/issue";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

describe("findDraftInReply", (): void => {
  it("블록이 없으면 null", (): void => {
    expect(findDraftInReply("어떤 화면인가요?")).toBeNull();
  });

  it("마지막 초안의 제목과 본문을 꺼낸다", (): void => {
    const reply: string = "<issue>\n# 옛 제목\n## 목표\n옛\n</issue>\n고쳤어요\n<issue>\n# 새 제목\n## 목표\n새\n\n## 완료 기준\n- [ ] 된다\n</issue>";
    expect(findDraftInReply(reply)).toEqual({
      title: "새 제목",
      body: "## 목표\n새\n\n## 완료 기준\n- [ ] 된다",
    });
  });

  it("대화창에는 블록을 빼고 말만 남긴다", (): void => {
    expect(removeDraftFromReply("정리했어요.\n\n<issue>\n# 제목\n본문\n</issue>\n\n확인해 주세요.")).toBe("정리했어요.\n\n확인해 주세요.");
  });
});

describe("addCurrentDraft", (): void => {
  it("초안이 있으면 끝에 붙이고, 대화창에는 사람 말만 보인다", (): void => {
    const sent: string = addCurrentDraft("완료 기준 하나 더", {
      title: "제목",
      body: "## 완료 기준\n- [ ] 된다",
    });
    expect(sent).toContain("<current-issue>\n# 제목\n## 완료 기준");
    expect(removeAttachments(sent)).toBe("완료 기준 하나 더");
  });

  it("초안이 비었으면 그대로 보낸다", (): void => {
    expect(addCurrentDraft("배송비", { title: "", body: " " })).toBe("배송비");
  });
});

describe("makeIssueList", (): void => {
  const CLOSED: IssueCard["state"] = { progress: Progress.WAITING, stage: Stage.CLOSED };
  const HALTED: IssueCard["state"] = {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  };

  it("열린 이슈는 모두 지금 상태와 함께, 닫힌 이슈는 제목만 10개까지 적는다", (): void => {
    const closedCards: IssueCard[] = Array.from({ length: 12 }, (_none: unknown, index: number): IssueCard => card(100 + index, CLOSED));
    const cards: IssueCard[] = [card(11, HALTED), card(12, HALTED), card(17, { progress: Progress.WAITING, stage: Stage.QUEUE }), ...closedCards];
    const guide = {
      cause: PersonCause.TEST_ROUNDS,
      whatHappened: "테스트가 3번 통과하지 못해 멈췄어요.",
      steps: [],
      actions: [],
    };
    const personGuides = new Map([[11, { guide, reasonComment: null, reason: null }]]);

    const lines: string[] = makeIssueList(cards, personGuides).split("\n");

    expect(lines.slice(0, 5)).toEqual([
      "열린 이슈:",
      "- #11 이슈11 — 테스트가 3번 통과하지 못해 멈췄어요.",
      "- #12 이슈12 — 자동 작업이 멈췄어요.",
      "- #17 이슈17 — 착수를 기다려요",
      "최근 닫힌 이슈:",
    ]);
    expect(lines.slice(5)).toHaveLength(10);
    expect(lines[5]).toBe("- #100 이슈100");
  });

  it("이슈가 없는 쪽은 없음이라고 적는다", (): void => {
    expect(makeIssueList([], new Map())).toBe("열린 이슈:\n- 없음\n최근 닫힌 이슈:\n- 없음");
  });
});

describe("addIssueList", (): void => {
  it("이슈 목록과 초안을 함께 붙여도 대화창에는 사람 말만 보인다", (): void => {
    const withIssues: string = addIssueList("추천해 주세요", "열린 이슈:\n- 없음");
    const sent: string = addCurrentDraft(withIssues, { title: "제목", body: "본문" });
    expect(sent).toContain("추천해 주세요\n\n<repo-issues>\n열린 이슈:\n- 없음\n</repo-issues>");
    expect(removeAttachments(sent)).toBe("추천해 주세요");
    expect(removeAttachments(withIssues)).toBe("추천해 주세요");
  });

  it("이슈 목록이 비었으면 그대로 보낸다", (): void => {
    expect(addIssueList("배송비", "")).toBe("배송비");
  });
});
