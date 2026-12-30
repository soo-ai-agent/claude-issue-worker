// 저장소의 테스트 파일을 골라 테스트 목록을 만들고, 테스터가 보고에 적은 「하는 일」을 붙인다
import {
  getTestKind,
  isPythonFile,
  type ParsedTest,
  readFileTests,
  type TestKind,
} from "@/features/tests/utils/read-file-tests";
import { isInTestPaths } from "@/features/tests/utils/test-paths";
import type { TestStep } from "@/features/tests/utils/test-report";

const CATALOG_FILE_LIMIT = 30;
const CATALOG_REPORT_LIMIT = 10;

// 맞는 글의 보기: cart.ts, cart.mjs, cart.jsx (cart.d.ts 는 아니다)
const JS_FILE = /(?<!\.d)\.[cm]?[jt]sx?$/;
// 맞는 글의 보기: cart.test.ts, cart.spec.js, test_cart.py, cart_test.py
const TEST_FILE_NAME = /(?:\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)test_[^/]*\.py|_test\.py)$/;
// 맞는 글의 보기: web/playwright.config.ts
const SCREEN_CONFIG = /(?:^|\/)playwright\.config\.[cm]?[jt]s$/;

interface PickedPaths {
  // 테스트 경로에 맞는 파일의 수
  count: number;
  // 그 가운데 읽을 파일
  paths: string[];
}

// 테스트 경로에 맞는 코드 파일을 고른다. 많으면 이름이 테스트 파일 꼴인 것부터 상한까지 고른다
export function pickCatalogPaths(
  paths: string[],
  testPaths: string,
  limit: number = CATALOG_FILE_LIMIT,
): PickedPaths {
  const codePaths = paths.filter((path) => JS_FILE.test(path) || isPythonFile(path));
  const matched = codePaths.filter((path) => isInTestPaths(path, testPaths));
  const testNamed = matched.filter((path) => TEST_FILE_NAME.test(path));
  const others = matched.filter((path) => !TEST_FILE_NAME.test(path));
  return { count: matched.length, paths: [...testNamed, ...others].slice(0, limit) };
}

// 보고를 읽을 PR 을 고른다. 최근 것부터 겹치지 않게 상한까지
export function getRecentPrs(
  rows: { pr: number | null }[],
  limit: number = CATALOG_REPORT_LIMIT,
): number[] {
  const prs = new Set<number>();
  for (const row of rows) {
    if (row.pr !== null) {
      prs.add(row.pr);
    }
  }
  return [...prs].slice(0, limit);
}

export function hasScreenConfig(paths: string[]): boolean {
  return paths.some((path) => SCREEN_CONFIG.test(path));
}

// 보고에 적힌 테스트 하나와 그 보고가 달린 PR
export interface ReportStep extends TestStep {
  pr: number;
}

export interface CatalogTest extends ParsedTest {
  // 보고에 적힌 「하는 일」과 그 보고가 달린 PR. 적힌 것이 없으면 비어 있다
  steps: string[];
  pr: number | null;
}

export interface CatalogFile {
  path: string;
  kind: TestKind;
  text: string;
  tests: CatalogTest[];
}

export interface Catalog {
  files: CatalogFile[];
  // 어느 테스트의 설명인지 찾지 못한 것
  unmatched: ReportStep[];
}

// texts 는 [파일 경로, 파일의 글] 이다
export function makeCatalog(
  texts: [string, string][],
  steps: ReportStep[],
  hasConfig: boolean,
): Catalog {
  const testsByFile = texts.map(([path, text]) => readFileTests(path, text));
  const uniqueNames = getUniqueNames(testsByFile.flat());
  const files = texts.map(([path, text], index) => ({
    path,
    kind: getTestKind(path, text, hasConfig),
    text,
    tests: testsByFile[index].map((test) => addSteps(test, steps, uniqueNames)),
  }));
  return { files, unmatched: getUnmatchedSteps(steps, uniqueNames) };
}

const NAME_JOINERS = [" › ", " > ", " "];
// 테스터가 이름 뒤에 붙이는 결과. 맞는 글의 보기: " (통과)"
const RESULT_NOTE = /\s*\((?:실행 못 함|통과|실패)\)$/;
const SPACES = /\s+/g;

function removeExtraSpaces(text: string): string {
  return text.trim().replace(SPACES, " ");
}

// 테스터가 보고에 이 테스트를 적을 때 쓸 만한 이름. 예: 합계를 더한다, 장바구니 › 합계를 더한다
function getPossibleNames(test: ParsedTest): string[] {
  const names = new Set([removeExtraSpaces(test.name)]);
  for (const joiner of NAME_JOINERS) {
    const fullName = [...test.groups, test.name].join(joiner);
    names.add(removeExtraSpaces(fullName));
  }
  names.delete("");
  return [...names];
}

function hasStepName(step: TestStep, names: Set<string>): boolean {
  const name = removeExtraSpaces(step.name);
  const nameWithoutResult = removeExtraSpaces(step.name.replace(RESULT_NOTE, ""));
  return names.has(name) || names.has(nameWithoutResult);
}

// 보고 표에는 파일 칸이 없어 이름이 같은 테스트가 둘이면 어느 것의 설명인지 알 수 없다
function getUniqueNames(tests: ParsedTest[]): Set<string> {
  const counts = new Map<string, number>();
  for (const name of tests.flatMap(getPossibleNames)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const uniqueNames = new Set<string>();
  for (const [name, count] of counts) {
    if (count === 1) {
      uniqueNames.add(name);
    }
  }
  return uniqueNames;
}

function addSteps(test: ParsedTest, steps: ReportStep[], uniqueNames: Set<string>): CatalogTest {
  const names = getPossibleNames(test).filter((name) => uniqueNames.has(name));
  const found = steps.find((step) => hasStepName(step, new Set(names)));
  if (found === undefined) {
    return { ...test, steps: [], pr: null };
  }
  return { ...test, steps: splitSteps(found), pr: found.pr };
}

// 이름이 같은 설명이 여럿이면 앞의 것(최근 PR)만 남긴다
function getUnmatchedSteps(steps: ReportStep[], uniqueNames: Set<string>): ReportStep[] {
  const unmatched = new Map<string, ReportStep>();
  for (const step of steps) {
    const name = removeExtraSpaces(step.name);
    if (!hasStepName(step, uniqueNames) && !unmatched.has(name)) {
      unmatched.set(name, step);
    }
  }
  return [...unmatched.values()];
}

// 「화면을 연다 → 합계를 본다」를 단계마다 나눈다
export function splitSteps(step: TestStep): string[] {
  const parts = step.steps.split("→").map((part) => part.trim());
  return parts.filter((part) => part !== "");
}
