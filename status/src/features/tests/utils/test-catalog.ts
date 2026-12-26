import { matchesTestPaths } from "@/features/tests/utils/tester-setup";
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

const JS_FILE: RegExp = /(?<!\.d)\.[cm]?[jt]sx?$/;
const PY_FILE: RegExp = /\.py$/;
const TEST_NAMED: RegExp = /(?:\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)test_[^/]*\.py|_test\.py)$/;
const SCREEN_CONFIG: RegExp = /(?:^|\/)playwright\.config\.[cm]?[jt]s$/;
export const CATALOG_FILE_LIMIT: number = 30;
export const CATALOG_REPORT_LIMIT: number = 10;

const JS_CALL: RegExp = /^(\s*)(x?)(describe|test|it)((?:\.\w+)*)\s*\(\s*(["'`])((?:\\.|(?!\5).)*)\5\s*(?:[,)]|$)/;
const JS_RUN: RegExp = /^(?:only|concurrent|sequential|slow|fails|failing)$/;
const JS_SKIP: RegExp = /^(?:skip|todo|fixme)$/;
// JS 의 \w 는 영문만 맞아 한글 이름은 \p{L} 로 받는다
const PY_DEF: RegExp = /^(\s*)(?:async\s+)?(def|class)\s+([\p{L}\p{N}_]+)\s*[(:]/u;
const JS_SCREEN: RegExp = /^\s*(?:(?:import\b|\}).*\bfrom\s*|import\s*|(?:const|let|var)\b.*=\s*(?:await\s+import|require)\s*\(\s*)["']@?playwright(?:\/test)?["']/;
const PY_SCREEN: RegExp = /^\s*(?:from|import)\s+playwright\b/;
const MULTILINE: readonly string[] = ["*/", "`", "\"\"\"", "'''"];
const ROW_NOTE: RegExp = /\s*\((?:실행 못 함|통과|실패)\)$/;

export interface PickedPaths {
  readonly count: number;
  readonly paths: string[];
}

export function catalogPathsOf(paths: readonly string[], patterns: string, limit: number = CATALOG_FILE_LIMIT): PickedPaths {
  const all: string[] = paths.filter((path: string): boolean => (JS_FILE.test(path) || PY_FILE.test(path)) && matchesTestPaths(path, patterns));
  const named: string[] = all.filter((path: string): boolean => TEST_NAMED.test(path));
  return { count: all.length, paths: [...named, ...all.filter((path: string): boolean => !TEST_NAMED.test(path))].slice(0, limit) };
}

export function recentPrsOf(rows: readonly { readonly pr: number | null }[], limit: number = CATALOG_REPORT_LIMIT): number[] {
  return [...new Set(rows.map((row: { readonly pr: number | null }): number | null => row.pr).filter((pr: number | null): pr is number => pr !== null))]
    .slice(0, limit);
}

export function hasScreenConfig(paths: readonly string[]): boolean {
  return paths.some((path: string): boolean => SCREEN_CONFIG.test(path));
}

// ponytail: 템플릿 문자열의 ${ } 안에 든 ` 와 정규식의 [ ] 안에 든 / 는 가리지 못한다
function codeLinesOf(text: string, isPython: boolean): string[] {
  const openers: readonly string[] = isPython ? ["\"\"\"", "'''", "#", "\"", "'"] : ["/*", "//", "`", "\"", "'"];
  const hidden: Set<number> = new Set();
  let close: string | null = null;
  let before: string = "";
  let line: number = 0;
  for (let index: number = 0; index < text.length; index += 1) {
    const char: string = text[index];
    if (char === "\n") {
      line += 1;
      close = close !== null && MULTILINE.includes(close) ? close : null;
      if (close !== null) {
        hidden.add(line);
      }
    } else if (close === null) {
      const opener: string | undefined = openers.find((mark: string): boolean => text.startsWith(mark, index))
        ?? (!isPython && char === "/" && "(,=:[!&|?{};+-*%~^".includes(before) ? "/" : undefined);
      if (opener !== undefined) {
        close = opener === "/*" ? "*/" : opener === "//" || opener === "#" ? "\n" : opener;
        index += opener.length - 1;
      }
      before = char.trim() === "" ? before : char;
    } else if (char === "\\" && close !== "*/" && text[index + 1] !== "\n") {
      index += 1;
    } else if (text.startsWith(close, index)) {
      index += close.length - 1;
      close = null;
    }
  }
  return text.split("\n").map((value: string, index: number): string => (hidden.has(index) ? "" : value));
}

interface Found extends ParsedTest {
  readonly indent: number;
  readonly isGroup: boolean;
}

function jsFound(line: string, next: string): Found[] {
  // prettier 는 긴 테스트 이름을 다음 줄로 내린다
  const match: RegExpExecArray | null = JS_CALL.exec(/\(\s*$/.test(line) ? line + next.trim() : line);
  if (match === null || (match[5] === "`" && match[6].includes("${"))) {
    return [];
  }
  const tails: string[] = match[4].split(".").filter(Boolean);
  const isGroup: boolean = match[3] === "describe" || tails.includes("describe");
  if (!isGroup && !tails.every((tail: string): boolean => JS_RUN.test(tail) || JS_SKIP.test(tail))) {
    return [];
  }
  return [{
    indent: match[1].length,
    isGroup: isGroup,
    name: match[6].replace(/\\(.)/g, "$1"),
    groups: [],
    isSkipped: match[2] === "x" || tails.some((tail: string): boolean => JS_SKIP.test(tail)),
  }];
}

function pyFound(line: string): Found[] {
  const match: RegExpExecArray | null = PY_DEF.exec(line);
  return match === null || (match[2] === "def" && !match[3].startsWith("test"))
    ? []
    : [{ indent: match[1].length, isGroup: match[2] === "class", name: match[3], groups: [], isSkipped: false }];
}

// ponytail: 변수나 반복문으로 만든 테스트 이름은 읽지 못해 수에서 빠진다
export function testsOfFile(path: string, text: string): ParsedTest[] {
  const isPython: boolean = PY_FILE.test(path);
  const lines: string[] = codeLinesOf(text, isPython);
  const found: Found[] = lines.flatMap((line: string, index: number): Found[] => (isPython ? pyFound(line) : jsFound(line, lines[index + 1] ?? "")));
  let open: Found[] = [];
  return found.flatMap((item: Found): ParsedTest[] => {
    open = open.filter((group: Found): boolean => group.indent < item.indent);
    if (item.isGroup) {
      open = [...open, item];
      return [];
    }
    return [{
      name: item.name,
      groups: open.map((group: Found): string => group.name),
      isSkipped: item.isSkipped || open.some((group: Found): boolean => group.isSkipped),
    }];
  });
}

// ponytail: Playwright 를 다른 파일에서 다시 내보내 쓰면 기본 테스트로 보인다
export function kindOfFile(path: string, text: string, hasConfig: boolean): TestKind {
  const isPython: boolean = PY_FILE.test(path);
  const mark: RegExp | null = isPython ? PY_SCREEN : hasConfig ? JS_SCREEN : null;
  return mark !== null && codeLinesOf(text, isPython).some((line: string): boolean => mark.test(line)) ? TestKind.SCREEN : TestKind.BASIC;
}

function tidy(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function keysOf(test: ParsedTest): string[] {
  const joined: string[] = test.groups.length === 0 ? [] : [" › ", " > ", " "].map((mark: string): string => [...test.groups, test.name].join(mark));
  return [...new Set([test.name, ...joined].map(tidy))].filter((key: string): boolean => key !== "");
}

function rowKeysOf(row: TestStep): string[] {
  return [tidy(row.name), tidy(row.name.replace(ROW_NOTE, ""))];
}

// 보고 표에는 파일 칸이 없어 이름이 같은 테스트가 둘이면 어느 것의 설명인지 알 수 없다
export function catalogOf(texts: readonly (readonly [string, string])[], steps: readonly ReportStep[], hasConfig: boolean): Catalog {
  const parsed: (readonly [string, string, ParsedTest[]])[] = texts.map(([path, text]): readonly [string, string, ParsedTest[]] => [path, text, testsOfFile(path, text)] as const);
  const counts: Map<string, number> = new Map();
  for (const key of parsed.flatMap(([, , tests]): string[] => tests.flatMap(keysOf))) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const isUsable = (key: string): boolean => counts.get(key) === 1;
  const seen: Set<string> = new Set();
  return {
    files: parsed.map(([path, text, tests]): CatalogFile => ({
      path: path,
      kind: kindOfFile(path, text, hasConfig),
      text: text,
      tests: tests.map((test: ParsedTest): CatalogTest => {
        const keys: string[] = keysOf(test).filter(isUsable);
        const row: ReportStep | null = steps.find((step: ReportStep): boolean => rowKeysOf(step).some((key: string): boolean => keys.includes(key))) ?? null;
        return { ...test, steps: row === null ? [] : stepsOf(row), pr: row?.pr ?? null };
      }),
    })),
    unmatched: steps.filter((step: ReportStep): boolean => {
      const key: string = tidy(step.name);
      if (rowKeysOf(step).some(isUsable) || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    }),
  };
}

export function stepsOf(row: TestStep): string[] {
  return row.steps.split(/\s*→\s*/).filter(Boolean);
}
