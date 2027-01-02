import type { TestRow } from "@/features/tests/types";
import { getTestKind, isPythonFile, type ParsedTest, readFileTests, type TestKind } from "@/features/tests/utils/read-file-tests";
import { isInTestPaths } from "@/features/tests/utils/test-paths";
import { readTestSteps, type TestStep } from "@/features/tests/utils/test-report";

const CATALOG_FILE_LIMIT: number = 30;
const CATALOG_REPORT_LIMIT: number = 10;

// 예: cart.ts, cart.mjs, cart.jsx (cart.d.ts 는 아니다)
const JS_FILE: RegExp = /(?<!\.d)\.[cm]?[jt]sx?$/;
// 예: cart.test.ts, cart.spec.js, test_cart.py, cart_test.py
const TEST_FILE_NAME: RegExp = /(?:\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)test_[^/]*\.py|_test\.py)$/;
// 예: web/playwright.config.ts
const SCREEN_CONFIG: RegExp = /(?:^|\/)playwright\.config\.[cm]?[jt]s$/;

export interface PickedPaths {
  count: number;
  paths: string[];
}

export function pickCatalogPaths(paths: readonly string[], testPaths: string): PickedPaths {
  const codePaths: string[] = paths.filter((path: string): boolean => JS_FILE.test(path) || isPythonFile(path));
  const matched: string[] = codePaths.filter((path: string): boolean => isInTestPaths(path, testPaths));
  const testNamed: string[] = matched.filter((path: string): boolean => TEST_FILE_NAME.test(path));
  const others: string[] = matched.filter((path: string): boolean => !TEST_FILE_NAME.test(path));
  return { count: matched.length, paths: [...testNamed, ...others].slice(0, CATALOG_FILE_LIMIT) };
}

type RowPr = Pick<TestRow, "pr">;

export function getRecentPrs(rows: readonly RowPr[]): number[] {
  const prs: number[] = rows.flatMap((row: RowPr): number[] => (row.pr === null ? [] : [row.pr]));
  return [...new Set(prs)].slice(0, CATALOG_REPORT_LIMIT);
}

export function hasScreenConfig(paths: readonly string[]): boolean {
  return paths.some((path: string): boolean => SCREEN_CONFIG.test(path));
}

export interface ReportStep extends TestStep {
  pr: number;
}

export function makeReportSteps(prs: readonly number[], reports: readonly string[]): ReportStep[] {
  return prs.flatMap((pr: number, index: number): ReportStep[] => readTestSteps(reports[index]).map((step: TestStep): ReportStep => ({ ...step, pr })));
}

export interface CatalogTest extends ParsedTest {
  steps: string[];
  pr: number;
}

export interface CatalogFile {
  path: string;
  kind: TestKind;
  text: string;
  tests: CatalogTest[];
}

export interface Catalog {
  files: CatalogFile[];
  unmatched: ReportStep[];
}

export function makeCatalog(texts: readonly [string, string][], steps: readonly ReportStep[], hasConfig: boolean): Catalog {
  const testsByFile: ParsedTest[][] = texts.map(([path, text]: [string, string]): ParsedTest[] => readFileTests(path, text));
  const uniqueNames: Set<string> = getUniqueNames(testsByFile.flat());
  const files: CatalogFile[] = texts.map(
    ([path, text]: [string, string], index: number): CatalogFile => ({
      path,
      kind: getTestKind(path, text, hasConfig),
      text,
      tests: testsByFile[index].map((test: ParsedTest): CatalogTest => addSteps(test, steps, uniqueNames)),
    }),
  );
  return { files, unmatched: getUnmatchedSteps(steps, uniqueNames) };
}

const NAME_JOINERS: string[] = [" › ", " > ", " "];
// 예: " (통과)"
const RESULT_NOTE: RegExp = /\s*\((?:실행 못 함|통과|실패)\)$/;
const SPACES: RegExp = /\s+/g;

function removeExtraSpaces(text: string): string {
  return text.trim().replace(SPACES, " ");
}

function getPossibleNames(test: ParsedTest): string[] {
  const names: Set<string> = new Set([removeExtraSpaces(test.name)]);
  for (const joiner of NAME_JOINERS) {
    const fullName: string = [...test.groups, test.name].join(joiner);
    names.add(removeExtraSpaces(fullName));
  }
  names.delete("");
  return [...names];
}

function hasStepName(step: TestStep, names: Set<string>): boolean {
  const name: string = removeExtraSpaces(step.name);
  const nameWithoutResult: string = removeExtraSpaces(step.name.replace(RESULT_NOTE, ""));
  return names.has(name) || names.has(nameWithoutResult);
}

// 보고 표에는 파일 칸이 없어 이름이 같은 테스트가 둘이면 어느 것의 설명인지 알 수 없다
function getUniqueNames(tests: readonly ParsedTest[]): Set<string> {
  const counts: Map<string, number> = new Map<string, number>();
  for (const name of tests.flatMap(getPossibleNames)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const uniqueNames: Set<string> = new Set<string>();
  for (const [name, count] of counts) {
    if (count === 1) {
      uniqueNames.add(name);
    }
  }
  return uniqueNames;
}

function addSteps(test: ParsedTest, steps: readonly ReportStep[], uniqueNames: Set<string>): CatalogTest {
  const names: string[] = getPossibleNames(test).filter((name: string): boolean => uniqueNames.has(name));
  const found: ReportStep | undefined = steps.find((step: ReportStep): boolean => hasStepName(step, new Set(names)));
  if (found === undefined) {
    return { ...test, steps: [], pr: 0 };
  }
  return { ...test, steps: splitSteps(found), pr: found.pr };
}

function getUnmatchedSteps(steps: readonly ReportStep[], uniqueNames: Set<string>): ReportStep[] {
  const unmatched: Map<string, ReportStep> = new Map<string, ReportStep>();
  for (const step of steps) {
    const name: string = removeExtraSpaces(step.name);
    if (!hasStepName(step, uniqueNames) && !unmatched.has(name)) {
      unmatched.set(name, step);
    }
  }
  return [...unmatched.values()];
}

export function splitSteps(step: TestStep): string[] {
  const parts: string[] = step.steps.split("→").map((part: string): string => part.trim());
  return parts.filter((part: string): boolean => part !== "");
}
