import { describe, expect, it } from "vitest";

import {
  removeDraftFromReply,
  findDraftInReply,
  removeCurrentDraft,
  addCurrentDraft,
} from "./issue-draft";

describe("findDraftInReply", () => {
  it("블록이 없으면 null", () => {
    expect(findDraftInReply("어떤 화면인가요?")).toBeNull();
  });

  it("마지막 초안의 제목과 본문을 꺼낸다", () => {
    const reply =
      "<issue>\n# 옛 제목\n## 목표\n옛\n</issue>\n고쳤어요\n<issue>\n# 새 제목\n## 목표\n새\n\n## 완료 기준\n- [ ] 된다\n</issue>";
    expect(findDraftInReply(reply)).toEqual({
      title: "새 제목",
      body: "## 목표\n새\n\n## 완료 기준\n- [ ] 된다",
    });
  });

  it("대화창에는 블록을 빼고 말만 남긴다", () => {
    expect(
      removeDraftFromReply("정리했어요.\n\n<issue>\n# 제목\n본문\n</issue>\n\n확인해 주세요."),
    ).toBe("정리했어요.\n\n확인해 주세요.");
  });
});

describe("addCurrentDraft", () => {
  it("초안이 있으면 끝에 붙이고, 대화창에는 사람 말만 보인다", () => {
    const sent = addCurrentDraft("완료 기준 하나 더", {
      title: "제목",
      body: "## 완료 기준\n- [ ] 된다",
    });
    expect(sent).toContain("<current-issue>\n# 제목\n## 완료 기준");
    expect(removeCurrentDraft(sent)).toBe("완료 기준 하나 더");
  });

  it("초안이 비었으면 그대로 보낸다", () => {
    expect(addCurrentDraft("배송비", { title: "", body: " " })).toBe("배송비");
  });
});
