// 테스터의 보고(PR 코멘트, report.md)에서 「쓴 테스트」 표와 「완료 기준별 결과」 표를 읽는다
import type { FailedTest } from "@/features/tests/types";

// 테스터가 보고에 적은 테스트 하나와 그 테스트가 하는 일
export interface TestStep {
  name: string;
  steps: string;
}

// 표의 한 줄. 칸은 「테스트 이름 | 하는 일 | 결과」 차례이고, 옛 보고에는 결과 칸이 없어 result 가 빈 글이다
interface TestTableRow extends TestStep {
  result: string;
}

const TESTS_HEADING = /^## 쓴 테스트[ \t]*$/m;
const CRITERIA_HEADING = /^## 완료 기준별 결과[ \t]*$/m;
const NEXT_HEADING = /^## /m;
// 표의 제목 줄 밑에 긋는 줄. 맞는 글의 보기: ---, :--:
const TABLE_LINE = /^:?-+:?$/;
const OUTER_BACKTICKS = /^`|`$/g;
// 칸을 가르는 |. 칸 안에 적은 「\|」 는 가르지 않는다. 맞는 글의 보기: 「| a \| b | 연다 |」 의 첫째, 셋째, 넷째 |
const CELL_BORDER = /(?<!\\)\|/;

// 제목 다음 줄부터 다음 「## 」 앞까지에서 표의 줄만 칸으로 나눠 돌려준다
function readTableRows(report: string, heading: RegExp): string[][] {
  const afterHeading = report.split(heading)[1];
  if (afterHeading === undefined) {
    return [];
  }
  const section = afterHeading.split(NEXT_HEADING)[0];
  const tableLines = section.split("\n").filter((line) => line.startsWith("|"));
  return tableLines.map(splitTableRow);
}

function splitTableRow(line: string): string[] {
  // 줄의 처음과 끝에 있는 | 바깥은 빈칸이라 뺀다
  const cells = line.trim().split(CELL_BORDER).slice(1, -1);
  return cells.map((cell) => cell.replaceAll("\\|", "|").trim());
}

function readTestTable(report: string): TestTableRow[] {
  const rows: TestTableRow[] = [];
  for (const cells of readTableRows(report, TESTS_HEADING)) {
    if (cells.length < 2) {
      continue;
    }
    const [nameCell, steps, result = ""] = cells;
    const name = nameCell.replace(OUTER_BACKTICKS, "");
    const isTableHead = name === "테스트 이름" || TABLE_LINE.test(name);
    if (!isTableHead) {
      rows.push({ name, steps, result });
    }
  }
  return rows;
}

export function readTestSteps(report: string): TestStep[] {
  return readTestTable(report).map(({ name, steps }) => ({ name, steps }));
}

const FAILED_MARK = "❌";
// 결과 칸에서 ❌ 뒤에 오는 머리말. 맞는 글의 보기: 「 실패 — 」, 「 실패** — 」, 「 실패: 」
const FAILED_HEAD = /^[\s*]*(?:실패)?[\s*]*[—:-]?\s*/;

// 결과 칸에 ❌ 가 붙은 테스트를 고른다. 결과 칸이 없는 옛 보고에서는 빈 목록이다
export function readFailedTests(report: string): FailedTest[] {
  const failedTests: FailedTest[] = [];
  for (const { name, result } of readTestTable(report)) {
    const markStart = result.indexOf(FAILED_MARK);
    if (markStart === -1) {
      continue;
    }
    const afterMark = result.slice(markStart + FAILED_MARK.length);
    failedTests.push({ name, why: afterMark.replace(FAILED_HEAD, "") });
  }
  return failedTests;
}

// 「완료 기준별 결과」 표에서 결과 칸에 mark(❌ 실패, ➖ 확인 못 함)가 붙은 완료 기준을 고른다.
// 표의 줄은 「| 완료 기준 | 결과 | 어떻게 확인했나 |」 모양이고, why 에 「어떻게 확인했나」를 담는다
export function readCriteriaWithMark(report: string, mark: string): FailedTest[] {
  const criteria: FailedTest[] = [];
  for (const cells of readTableRows(report, CRITERIA_HEADING)) {
    const [name = "", result = "", why = ""] = cells;
    if (result.includes(mark)) {
      criteria.push({ name, why });
    }
  }
  return criteria;
}

// 테스트 이름을 적지 않은 옛 보고에서 실패한 테스트 대신 보여 줄, 통과하지 못한 완료 기준
export function readUnmetCriteria(report: string): FailedTest[] {
  return readCriteriaWithMark(report, FAILED_MARK);
}
