import { expect, test } from "vitest";

import { doneChecklist } from "./checklist";
import { IssueKind, issuePrompt, missingSections } from "./issue-prompt";

test("절과 완료 기준을 프롬프트 형식 본문으로 묶고, 빈 절은 뺀다", () => {
  const body: string = issuePrompt(
    [{ title: "목표", text: " 할인 계산 추가 " }, { title: "배경", text: "  " }, { title: "제약", text: "의존성 금지" }],
    "- 2250 을 돌려준다\n\n[ ] 아님\n* [x] npm test 통과",
  );
  expect(body).toBe("## 목표\n\n할인 계산 추가\n\n## 제약\n\n의존성 금지\n\n## 완료 기준\n\n- 2250 을 돌려준다\n- [ ] 아님\n- npm test 통과\n");
  expect(doneChecklist(body)).toHaveLength(3);
});

test("완료 기준이 없으면 빈 본문, 필수 절이 비면 그 제목을 알려 준다", () => {
  expect(issuePrompt([{ title: "목표", text: "x" }], " \n")).toBe("");
  expect(missingSections(IssueKind.BUG, { 목표: "x", "재현 방법": " " })).toEqual(["재현 방법", "기대 동작", "실제 동작"]);
});
