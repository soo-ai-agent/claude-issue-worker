import { expect, test } from "vitest";

import { readChecklist, readTaskNumber, readPlanTasks } from "./checklist";

test("완료 기준 절의 항목만 꺼낸다", (): void => {
  const body: string = "설명\n\n## 완료 기준\n\n- [ ] 첫째\n- 둘째\n\n## 참고\n\n- 셋째\n";
  expect(readChecklist(body)).toEqual(["첫째", "둘째"]);
  expect(readChecklist("## 완료 기준\n- [ ] \n")).toEqual([]);
  expect(readChecklist("## 완료 기준\n- [x] `npm test` 통과\n\n---\n**참고**\n")).toEqual(["`npm test` 통과"]);
  expect(readChecklist("## 완료기준\r\n-버튼이 보인다\r\n- [ ] 눌린다\r\n---\r\n")).toEqual(["버튼이 보인다", "눌린다"]);
});

test("계획의 할 일 절에서 번호 목록을 꺼낸다", (): void => {
  const plan: string = "📝 작업 계획이에요.\n\n## 할 일\n\n1. 모델 고치기\n2. 테스트 더하기\n\n## 위험\n\n1. 없음\n";
  expect(readPlanTasks(plan)).toEqual(["모델 고치기", "테스트 더하기"]);
});

test("커밋 본문의 할 일 줄에서 번호를 읽는다", (): void => {
  expect(readTaskNumber("fix: 모델 고치기\n\n할 일: 2/3")).toBe(2);
  expect(readTaskNumber("fix: 모델 고치기")).toBe(0);
  expect(readTaskNumber("fix: 할 일: 2/3 을 제목에 쓴 커밋")).toBe(0);
  expect(readTaskNumber("할 일: 1/2")).toBe(0);
  expect(readTaskNumber("fix: 제목\n\n할 일:\n2/3")).toBe(0);
});
