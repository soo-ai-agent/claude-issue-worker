import { expect, it } from "vitest";

import { readFailedTests, readTestSteps, readUnmetCriteria } from "@/features/tests/utils/test-report";

const OLD_REPORT: string = [
  "## 완료 기준별 결과",
  "| 완료 기준 | 결과 | 어떻게 확인했나 |",
  "|---|---|---|",
  "| 글이 보인다 | ✅ 통과 | 확인했어요 |",
  "## 쓴 테스트",
  "| 테스트 이름 | 하는 일 |",
  "|---|---|",
  "| 장바구니 화면에 담긴 상품의 전체 수량이 보인다 | 화면을 연다 → '담긴 상품: 3개' 글이 보이는지 본다 |",
  "| `장바구니 화면에 제목과 합계가 보인다` | 화면을 연다 → 제목과 합계가 보이는지 본다 |",
  "",
  "- 자세한 내용",
  "## 실행한 명령과 결과",
  "| 다른 표 | 값 |",
].join("\n");

const REPORT: string = [
  "## 완료 기준별 결과",
  "| 완료 기준 | 결과 | 어떻게 확인했나 |",
  "|---|---|---|",
  "| 0 을 넣어도 오류가 보인다 | ❌ 실패 | 합계가 0원으로 바뀌어요 |",
  "## 쓴 테스트",
  "| 테스트 이름 | 하는 일 | 결과 |",
  "|---|---|---|",
  "| 수량에 음수를 넣으면 오류 문구를 돌려준다 | 수량에 -1 을 넣는다 → 문구가 나오는지 본다 | ✅ 통과 |",
  "| `수량에 0 을 넣어도 오류 문구를 돌려준다` | 수량에 0 을 넣는다 → 같은 문구가 나오는지 본다 | ❌ 실패 — 오류 문구가 나와야 하는데 합계가 0원으로 바뀌었어요 |",
  "| 수량에 글자를 넣으면 오류 문구를 돌려준다 | 수량에 글자를 넣는다 → 문구가 나오는지 본다 | **❌ 실패**: 문구 대신 빈 화면이 나왔어요 |",
  "| 합계는 바뀌지 않는다 | 오류를 띄운다 → 합계를 본다 | ❌ |",
  "## 실행한 명령과 결과",
].join("\n");

it("보고의 「쓴 테스트」 표에서 테스트가 하는 일을 읽는다", (): void => {
  expect(readTestSteps(OLD_REPORT)).toEqual([
    {
      name: "장바구니 화면에 담긴 상품의 전체 수량이 보인다",
      steps: "화면을 연다 → '담긴 상품: 3개' 글이 보이는지 본다",
    },
    {
      name: "장바구니 화면에 제목과 합계가 보인다",
      steps: "화면을 연다 → 제목과 합계가 보이는지 본다",
    },
  ]);
  expect(readTestSteps("## 쓴 테스트\n- 하나를 더했어요\n## 실패 원인\n없음")).toEqual([]);
  expect(readTestSteps("")).toEqual([]);
});

it("결과 칸이 있는 표에서도 이름과 하는 일을 그대로 읽고, 표 머리와 구분 줄은 뺀다", (): void => {
  expect(readTestSteps(REPORT).slice(0, 2)).toEqual([
    {
      name: "수량에 음수를 넣으면 오류 문구를 돌려준다",
      steps: "수량에 -1 을 넣는다 → 문구가 나오는지 본다",
    },
    {
      name: "수량에 0 을 넣어도 오류 문구를 돌려준다",
      steps: "수량에 0 을 넣는다 → 같은 문구가 나오는지 본다",
    },
  ]);
  expect(readTestSteps(REPORT)).toHaveLength(4);
});

it("결과 칸에 ❌ 가 붙은 테스트만 이름과 까닭으로 읽고, 결과 칸이 없는 옛 보고에서는 아무것도 읽지 않는다", (): void => {
  expect(readFailedTests(REPORT)).toEqual([
    {
      name: "수량에 0 을 넣어도 오류 문구를 돌려준다",
      why: "오류 문구가 나와야 하는데 합계가 0원으로 바뀌었어요",
    },
    { name: "수량에 글자를 넣으면 오류 문구를 돌려준다", why: "문구 대신 빈 화면이 나왔어요" },
    { name: "합계는 바뀌지 않는다", why: "" },
  ]);
  expect(readFailedTests(OLD_REPORT)).toEqual([]);
});

it("칸 안에 「\\|」 로 적은 | 는 칸을 가르지 않고 글자로 읽는다", (): void => {
  const report: string = ["## 쓴 테스트", "| 테스트 이름 | 하는 일 | 결과 |", "|---|---|---|", "| `a \\|\\| b 를 고른다` | 연다 → 본다 | ❌ 실패 — 기대와 달라요 |"].join("\n");
  expect(readFailedTests(report)).toEqual([{ name: "a || b 를 고른다", why: "기대와 달라요" }]);
});

it("통과하지 못한 완료 기준은 「완료 기준별 결과」 표에서 ❌ 가 붙은 줄만 읽는다", (): void => {
  expect(readUnmetCriteria(REPORT)).toEqual([{ name: "0 을 넣어도 오류가 보인다", why: "합계가 0원으로 바뀌어요" }]);
  expect(readUnmetCriteria(OLD_REPORT)).toEqual([]);
});
