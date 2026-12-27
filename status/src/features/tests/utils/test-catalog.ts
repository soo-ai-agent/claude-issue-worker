import { isInTestPaths } from "@/features/tests/utils/test-paths";
import type { TestStep } from "@/features/tests/utils/tests";

export enum TestKind {
  SCREEN = "SCREEN",
  BASIC = "BASIC",
}

export interface ReportStep extends TestStep {
  readonly pr: number;
}

export interface ParsedTest {
  readonly name: string;
  readonly groups: readonly string[];
  readonly isSkipped: boolean;
}

export interface CatalogTest extends ParsedTest {
  readonly steps: readonly string[];
  readonly pr: number | null;
}

export interface CatalogFile {
  readonly path: string;
  readonly kind: TestKind;
  readonly text: string;
  readonly tests: readonly CatalogTest[];
}

export interface Catalog {
  readonly files: readonly CatalogFile[];
  readonly unmatched: readonly ReportStep[];
}

const JS_FILE = /(?<!\.d)\.[cm]?[jt]sx?$/;
const PYTHON_FILE = /\.py$/;
const TEST_FILE_NAME = /(?:\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)test_[^/]*\.py|_test\.py)$/;
const SCREEN_CONFIG = /(?:^|\/)playwright\.config\.[cm]?[jt]s$/;
export const CATALOG_FILE_LIMIT = 30;
export const CATALOG_REPORT_LIMIT = 10;

const JS_TEST_CALL = /^(\s*)(x?)(describe|test|it)((?:\.\w+)*)\s*\(\s*(["'`])((?:\\.|(?!\5).)*)\5\s*(?:[,)]|$)/;
const JS_RUN_TAIL = /^(?:only|concurrent|sequential|slow|fails|failing)$/;
const JS_SKIP_TAIL = /^(?:skip|todo|fixme)$/;
// JS 의 \w 는 영문만 맞아 한글 이름은 \p{L} 로 받는다
const PYTHON_TEST_DEF = /^(\s*)(?:async\s+)?(def|class)\s+([\p{L}\p{N}_]+)\s*[(:]/u;
const JS_SCREEN_IMPORT = /^\s*(?:(?:import\b|\}).*\bfrom\s*|import\s*|(?:const|let|var)\b.*=\s*(?:await\s+import|require)\s*\(\s*)["']@?playwright(?:\/test)?["']/;
const PYTHON_SCREEN_IMPORT = /^\s*(?:from|import)\s+playwright\b/;
const PYTHON_OPENERS = ["\"\"\"", "'''", "#", "\"", "'"];
const JS_OPENERS = ["/*", "//", "`", "\"", "'"];
const MULTILINE_CLOSERS = ["*/", "`", "\"\"\"", "'''"];
const LINE_END = "\n";
const CHARS_BEFORE_REGEXP = "(,=:[!&|?{};+-*%~^";
const NAME_JOINERS = [" › ", " > ", " "];
const ROW_NOTE = /\s*\((?:실행 못 함|통과|실패)\)$/;

export interface PickedPaths {
  readonly count: number;
  readonly paths: string[];
}

export function pickCatalogPaths(paths: readonly string[], patterns: string, limit: number = CATALOG_FILE_LIMIT): PickedPaths {
  const all = paths.filter((path) => (JS_FILE.test(path) || PYTHON_FILE.test(path)) && isInTestPaths(path, patterns));
  const testNamed = all.filter((path) => TEST_FILE_NAME.test(path));
  const others = all.filter((path) => !TEST_FILE_NAME.test(path));
  return { count: all.length, paths: [...testNamed, ...others].slice(0, limit) };
}

interface PrRow {
  readonly pr: number | null;
}

export function getRecentPrs(rows: readonly PrRow[], limit: number = CATALOG_REPORT_LIMIT): number[] {
  const prs = rows.map((row) => row.pr).filter((pr) => pr !== null);
  return [...new Set(prs)].slice(0, limit);
}

export function hasScreenConfig(paths: readonly string[]): boolean {
  return paths.some((path) => SCREEN_CONFIG.test(path));
}

interface ReadState {
  readonly closingMark: string | null;
  readonly previousChar: string;
}

function findOpener(line: string, index: number, previousChar: string, isPython: boolean): string | null {
  const openers = isPython ? PYTHON_OPENERS : JS_OPENERS;
  const opener = openers.find((mark) => line.startsWith(mark, index));
  if (opener !== undefined) {
    return opener;
  }
  const isRegExpStart = !isPython && line[index] === "/" && CHARS_BEFORE_REGEXP.includes(previousChar);
  return isRegExpStart ? "/" : null;
}

function getClosingMark(opener: string): string {
  if (opener === "/*") {
    return "*/";
  }
  return opener === "//" || opener === "#" ? LINE_END : opener;
}

// ponytail: 템플릿 문자열의 ${ } 안에 든 ` 와 정규식의 [ ] 안에 든 / 는 가리지 못한다
function readLine(line: string, start: ReadState, isPython: boolean): ReadState {
  let { closingMark, previousChar } = start;
  let index = 0;
  while (index < line.length) {
    if (closingMark === null) {
      const opener = findOpener(line, index, previousChar, isPython);
      closingMark = opener === null ? null : getClosingMark(opener);
      previousChar = line[index].trim() === "" ? previousChar : line[index];
      index += opener?.length ?? 1;
    } else if (line.startsWith(closingMark, index)) {
      index += closingMark.length;
      closingMark = null;
    } else {
      const isEscape = line[index] === "\\" && closingMark !== "*/";
      index += isEscape ? 2 : 1;
    }
  }
  const staysOpen = closingMark !== null && MULTILINE_CLOSERS.includes(closingMark);
  return { closingMark: staysOpen ? closingMark : null, previousChar: previousChar };
}

function getCodeLines(text: string, isPython: boolean): string[] {
  const codeLines: string[] = [];
  let state: ReadState = { closingMark: null, previousChar: "" };
  for (const line of text.split("\n")) {
    codeLines.push(state.closingMark === null ? line : "");
    state = readLine(line, state, isPython);
  }
  return codeLines;
}

interface FoundItem extends ParsedTest {
  readonly indent: number;
  readonly isGroup: boolean;
}

function findJsTests(line: string, next: string): FoundItem[] {
  // prettier 는 긴 테스트 이름을 다음 줄로 내린다
  const match = JS_TEST_CALL.exec(/\(\s*$/.test(line) ? line + next.trim() : line);
  if (match === null) {
    return [];
  }
  const [, indent, skipMark, caller, tailText, quote, name] = match;
  const isNameMadeByCode = quote === "`" && name.includes("${");
  const tails = tailText.split(".").filter(Boolean);
  const isGroup = caller === "describe" || tails.includes("describe");
  const isTest = tails.every((tail) => JS_RUN_TAIL.test(tail) || JS_SKIP_TAIL.test(tail));
  if (isNameMadeByCode || (!isGroup && !isTest)) {
    return [];
  }
  return [{
    indent: indent.length,
    isGroup: isGroup,
    name: name.replace(/\\(.)/g, "$1"),
    groups: [],
    isSkipped: skipMark === "x" || tails.some((tail) => JS_SKIP_TAIL.test(tail)),
  }];
}

function findPythonTests(line: string): FoundItem[] {
  const match = PYTHON_TEST_DEF.exec(line);
  if (match === null) {
    return [];
  }
  const [, indent, keyword, name] = match;
  const isGroup = keyword === "class";
  if (!isGroup && !name.startsWith("test")) {
    return [];
  }
  return [{ indent: indent.length, isGroup: isGroup, name: name, groups: [], isSkipped: false }];
}

// ponytail: 변수나 반복문으로 만든 테스트 이름은 읽지 못해 수에서 빠진다
export function readFileTests(path: string, text: string): ParsedTest[] {
  const isPython = PYTHON_FILE.test(path);
  const lines = getCodeLines(text, isPython);
  const found = lines.flatMap((line, index) => (isPython ? findPythonTests(line) : findJsTests(line, lines[index + 1] ?? "")));
  let openGroups: FoundItem[] = [];
  return found.flatMap((item): ParsedTest[] => {
    openGroups = openGroups.filter((group) => group.indent < item.indent);
    if (item.isGroup) {
      openGroups = [...openGroups, item];
      return [];
    }
    return [{
      name: item.name,
      groups: openGroups.map((group) => group.name),
      isSkipped: item.isSkipped || openGroups.some((group) => group.isSkipped),
    }];
  });
}

// ponytail: Playwright 를 다른 파일에서 다시 내보내 쓰면 기본 테스트로 보인다
export function getTestKind(path: string, text: string, hasConfig: boolean): TestKind {
  const isPython = PYTHON_FILE.test(path);
  if (!isPython && !hasConfig) {
    return TestKind.BASIC;
  }
  const screenImport = isPython ? PYTHON_SCREEN_IMPORT : JS_SCREEN_IMPORT;
  const usesScreen = getCodeLines(text, isPython).some((line) => screenImport.test(line));
  return usesScreen ? TestKind.SCREEN : TestKind.BASIC;
}

function removeExtraSpaces(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function getTestKeys(test: ParsedTest): string[] {
  const fullNames = NAME_JOINERS.map((joiner) => [...test.groups, test.name].join(joiner));
  return [...new Set([test.name, ...fullNames].map(removeExtraSpaces))].filter((key) => key !== "");
}

function getRowKeys(row: TestStep): string[] {
  return [removeExtraSpaces(row.name), removeExtraSpaces(row.name.replace(ROW_NOTE, ""))];
}

function hasRowKey(row: TestStep, keys: ReadonlySet<string>): boolean {
  return getRowKeys(row).some((key) => keys.has(key));
}

// 보고 표에는 파일 칸이 없어 이름이 같은 테스트가 둘이면 어느 것의 설명인지 알 수 없다
function getUniqueKeys(tests: readonly ParsedTest[]): Set<string> {
  const counts = new Map<string, number>();
  for (const key of tests.flatMap(getTestKeys)) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Set([...counts.keys()].filter((key) => counts.get(key) === 1));
}

function addSteps(test: ParsedTest, steps: readonly ReportStep[], uniqueKeys: ReadonlySet<string>): CatalogTest {
  const keys = new Set(getTestKeys(test).filter((key) => uniqueKeys.has(key)));
  const row = steps.find((step) => hasRowKey(step, keys));
  return row === undefined ? { ...test, steps: [], pr: null } : { ...test, steps: splitSteps(row), pr: row.pr };
}

function getUnmatchedSteps(steps: readonly ReportStep[], uniqueKeys: ReadonlySet<string>): ReportStep[] {
  const unmatched = new Map<string, ReportStep>();
  for (const step of steps) {
    const name = removeExtraSpaces(step.name);
    if (!hasRowKey(step, uniqueKeys) && !unmatched.has(name)) {
      unmatched.set(name, step);
    }
  }
  return [...unmatched.values()];
}

export function makeCatalog(texts: readonly (readonly [string, string])[], steps: readonly ReportStep[], hasConfig: boolean): Catalog {
  const testsByFile = texts.map(([path, text]) => readFileTests(path, text));
  const uniqueKeys = getUniqueKeys(testsByFile.flat());
  return {
    files: texts.map(([path, text], index): CatalogFile => ({
      path: path,
      kind: getTestKind(path, text, hasConfig),
      text: text,
      tests: testsByFile[index].map((test) => addSteps(test, steps, uniqueKeys)),
    })),
    unmatched: getUnmatchedSteps(steps, uniqueKeys),
  };
}

export function splitSteps(row: TestStep): string[] {
  return row.steps.split(/\s*→\s*/).filter(Boolean);
}
