import { describe, expect, it } from "vitest";

import { chatTextOfReply, draftOfReply } from "./issue-draft";

describe("draftOfReply", () => {
  it("블록이 없으면 null", () => {
    expect(draftOfReply("어떤 화면인가요?")).toBeNull();
  });

  it("마지막 초안의 제목과 본문을 꺼낸다", () => {
    const reply: string = "<issue>\n# 옛 제목\n## 목표\n옛\n</issue>\n고쳤어요\n<issue>\n# 새 제목\n## 목표\n새\n\n## 완료 기준\n- [ ] 된다\n</issue>";
    expect(draftOfReply(reply)).toEqual({ title: "새 제목", body: "## 목표\n새\n\n## 완료 기준\n- [ ] 된다" });
  });

  it("대화창에는 블록 대신 안내를 남긴다", () => {
    expect(chatTextOfReply("정리했어요.\n<issue>\n# 제목\n본문\n</issue>")).toBe("정리했어요.\n(초안을 오른쪽에 적었어요)");
  });
});
