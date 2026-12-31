import type { FailedTest } from "@/features/tests/types";

export interface TestStep {
  name: string;
  steps: string;
}

// 옛 보고에는 결과 칸이 없어 result 가 빈 글이다
interface TestTableRow extends TestStep {
  result: string;
}

const TESTS_HEADING = /^## 쓴 테스트[ \t]*$/m;
const CRITERIA_HEADING = /^## 완료 기준별 결과[ \t]*$/m;
const NEXT_HEADING = /^## /m;
// 맞는 글의 보기: ---, :--:
const TABLE_LINE = /^:?-+:?$/;
const OUTER_BACKTICKS = /^`|`$/g;
// 맞는 글의 보기: 「| a \| b | 연다 |」 의 첫째, 셋째, 넷째 |
const CELL_BORDER = /(?<!\\)\|/;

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
// 맞는 글의 보기: 「 실패 — 」, 「 실패** — 」, 「 실패: 」
const FAILED_HEAD = /^[\s*]*(?:실패)?[\s*]*[—:-]?\s*/;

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

export function readUnmetCriteria(report: string): FailedTest[] {
  return readCriteriaWithMark(report, FAILED_MARK);
}
