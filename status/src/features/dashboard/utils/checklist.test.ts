import { expect, test } from "vitest";

import { doneChecklist, taskNumberOfCommit, tasksOfPlan } from "./checklist";

test("완료 기준 절의 항목만 꺼낸다", () => {
  const body: string = "설명\n\n## 완료 기준\n\n- [ ] 첫째\n- 둘째\n\n## 참고\n\n- 셋째\n";
  expect(doneChecklist(body)).toEqual(["첫째", "둘째"]);
  // 엔진의 질문 코멘트에 든 빈 틀은 항목이 아니다
  expect(doneChecklist("## 완료 기준\n- [ ] \n")).toEqual([]);
  // 절 끝의 가로줄(---)과 굵은 글씨(**)는 목록 항목이 아니다
  expect(doneChecklist("## 완료 기준\n- [x] `npm test` 통과\n\n---\n**참고**\n")).toEqual(["`npm test` 통과"]);
});

test("계획의 할 일 절에서 번호 목록을 꺼낸다", () => {
  const plan: string = "📝 작업 계획이에요.\n\n## 할 일\n\n1. 모델 고치기\n2. 테스트 더하기\n\n## 위험\n\n1. 없음\n";
  expect(tasksOfPlan(plan)).toEqual(["모델 고치기", "테스트 더하기"]);
});

test("커밋 본문의 할 일 줄에서 번호를 읽는다", () => {
  expect(taskNumberOfCommit("fix: 모델 고치기\n\n할 일: 2/3")).toBe(2);
  expect(taskNumberOfCommit("fix: 모델 고치기")).toBe(0);
  expect(taskNumberOfCommit("fix: 할 일: 2/3 을 제목에 쓴 커밋")).toBe(0);
  // 엔진과 같이 제목 줄과 여러 줄에 걸친 것은 받지 않는다
  expect(taskNumberOfCommit("할 일: 1/2")).toBe(0);
  expect(taskNumberOfCommit("fix: 제목\n\n할 일:\n2/3")).toBe(0);
});
