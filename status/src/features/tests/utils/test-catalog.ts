import { matchesTestPaths } from "@/features/tests/utils/tester-setup";
import type { TestStep } from "@/features/tests/utils/tests";

/** 테스트 종류입니다. 화면 테스트는 실제 브라우저로 화면을 눌러 보는 테스트예요. */
export enum TestKind {
  SCREEN = "SCREEN",
  BASIC = "BASIC",
}

/** 보고의 「쓴 테스트」 표 한 줄과, 그 보고가 붙은 PR 입니다. */
export interface ReportStep extends TestStep {
  readonly pr: number;
}

/** 테스트 파일에서 읽은 테스트 하나입니다. */
export interface ParsedTest {
  readonly name: string;
  // 이 테스트를 감싼 묶음(describe, class) 이름. 바깥 것부터
  readonly groups: readonly string[];
  // 코드에서 꺼 둔 테스트(skip, todo, fixme). 테스터가 돌려도 돌지 않는다
  readonly isSkipped: boolean;
}

export interface CatalogTest extends ParsedTest {
  // 테스터가 보고에 쉬운 말로 적은 「하는 일」. 단계마다 하나. 적은 적이 없으면 빈 배열
  readonly steps: readonly string[];
  // 「하는 일」이 적힌 보고의 PR. 보고는 그 PR 의 코드로 쓴 것이라 지금 코드와 다를 수 있어 출처를 보인다
  readonly pr: number | null;
}

export interface CatalogFile {
  readonly path: string;
  readonly kind: TestKind;
  // 파일의 글 전체. 「이 파일의 코드 보기」에 쓴다
  readonly text: string;
  readonly tests: readonly CatalogTest[];
}

export interface Catalog {
  readonly files: readonly CatalogFile[];
  // 어느 테스트와도 하나로 맞지 않은 보고 줄. 여러 테스트를 묶어 적었거나 이름이 같은 테스트가 여럿인 줄이다
  readonly unmatched: readonly ReportStep[];
}

// 테스트 이름을 읽을 줄 아는 파일. 나머지(그림, json, 스냅샷, 타입 선언)는 읽지 않는다
const JS_FILE: RegExp = /(?<!\.d)\.[cm]?[jt]sx?$/;
const PY_FILE: RegExp = /\.py$/;
// 이름이 테스트 파일 꼴인 것. 상한을 채울 때 도우미 파일보다 먼저 읽는다
const TEST_NAMED: RegExp = /(?:\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)test_[^/]*\.py|_test\.py)$/;
const SCREEN_CONFIG: RegExp = /(?:^|\/)playwright\.config\.[cm]?[jt]s$/;
// 한 번에 내용을 읽는 테스트 파일 수. 파일마다 요청이 하나씩 든다
export const CATALOG_FILE_LIMIT: number = 30;
// 「하는 일」을 찾으려고 보고를 읽는 PR 수
export const CATALOG_REPORT_LIMIT: number = 10;

// test("이름", it.only('이름', test.describe(`이름` 같은 꼴. 이름 뒤가 , 나 ) 가 아니면("a" + b) 이름을 코드로 만든 것이라 버린다
const JS_CALL: RegExp = /^(\s*)(x?)(describe|test|it)((?:\.\w+)*)\s*\(\s*(["'`])((?:\\.|(?!\5).)*)\5\s*(?:[,)]|$)/;
// test 와 it 뒤에 붙어도 테스트인 꼬리. 나머지(step, use, beforeEach, each…)는 테스트가 아니다
const JS_RUN: RegExp = /^(?:only|concurrent|sequential|slow|fails|failing)$/;
const JS_SKIP: RegExp = /^(?:skip|todo|fixme)$/;
// JS 의 \w 는 영문뿐이라 한글 이름은 \p{L} 로 받는다
const PY_DEF: RegExp = /^(\s*)(?:async\s+)?(def|class)\s+([\p{L}\p{N}_]+)\s*[(:]/u;
const JS_SCREEN: RegExp = /^\s*(?:(?:import\b|\}).*\bfrom\s*|import\s*|(?:const|let|var)\b.*=\s*(?:await\s+import|require)\s*\(\s*)["']@?playwright(?:\/test)?["']/;
const PY_SCREEN: RegExp = /^\s*(?:from|import)\s+playwright\b/;
// 테스터가 보고의 이름 뒤에 붙이는 덧말
// 여러 줄에 걸칠 수 있는 주석과 문자열을 닫는 글자. 나머지(따옴표, 줄 주석, 정규식)는 줄 끝에서 닫힌 것으로 본다
const MULTILINE: readonly string[] = ["*/", "`", "\"\"\"", "'''"];
const ROW_NOTE: RegExp = /\s*\((?:실행 못 함|통과|실패)\)$/;

/** 테스트 경로에 맞는 파일 수(count)와 그 가운데 읽을 파일(paths)입니다. */
export interface PickedPaths {
  readonly count: number;
  readonly paths: string[];
}

/**
 * 설정의 테스트 경로에 맞고 이름을 읽을 줄 아는 파일을 고릅니다. 많으면 이름이 테스트 파일 꼴인 것부터 limit 개만 읽어요.
 *
 * @param paths - 기본 브랜치의 파일 경로 전부.
 * @param patterns - 설정의 테스트 경로(CLAUDE_TEST_PATHS).
 * @returns count 는 맞는 파일 수, paths 는 그 가운데 읽을 파일.
 */
export function catalogPathsOf(paths: readonly string[], patterns: string, limit: number = CATALOG_FILE_LIMIT): PickedPaths {
  const all: string[] = paths.filter((path: string): boolean => (JS_FILE.test(path) || PY_FILE.test(path)) && matchesTestPaths(path, patterns));
  const named: string[] = all.filter((path: string): boolean => TEST_NAMED.test(path));
  return { count: all.length, paths: [...named, ...all.filter((path: string): boolean => !TEST_NAMED.test(path))].slice(0, limit) };
}

/** 「하는 일」을 찾을 PR 입니다. 받은 순서(최근에 테스트한 것부터)대로 겹치지 않게 limit 개예요. */
export function recentPrsOf(rows: readonly { readonly pr: number | null }[], limit: number = CATALOG_REPORT_LIMIT): number[] {
  return [...new Set(rows.map((row: { readonly pr: number | null }): number | null => row.pr).filter((pr: number | null): pr is number => pr !== null))]
    .slice(0, limit);
}

/** 저장소가 화면 테스트 도구(Playwright)를 쓰는지 봅니다. 설정 파일이 있어야 화면 테스트를 따로 가려요. */
export function hasScreenConfig(paths: readonly string[]): boolean {
  return paths.some((path: string): boolean => SCREEN_CONFIG.test(path));
}

/**
 * 글을 줄로 나누되, 여러 줄 주석과 여러 줄 문자열 안에서 시작하는 줄은 비웁니다. 그 안의 test( 는 테스트가 아니에요.
 * 따옴표 문자열과 줄 주석은 줄 끝에서 닫힌 것으로 봐요.
 * 정규식 글자(/…/) 안의 따옴표와 ` 는 문자열로 치지 않아요. / 앞의 글자가 연산자나 여는 괄호면 정규식으로 봅니다.
 * 한계: 템플릿 문자열의 ${ } 안에 다시 든 `, 정규식의 [ ] 안에 든 / 는 가리지 못합니다.
 */
function codeLinesOf(text: string, isPython: boolean): string[] {
  const openers: readonly string[] = isPython ? ["\"\"\"", "'''", "#", "\"", "'"] : ["/*", "//", "`", "\"", "'"];
  const hidden: Set<number> = new Set();
  // 지금 안에 있는 주석이나 문자열을 닫는 글자. 밖이면 null
  let close: string | null = null;
  // 코드에서 바로 앞에 나온, 공백이 아닌 글자. / 가 나눗셈인지 정규식인지 가린다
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
  // prettier 가 긴 이름을 다음 줄로 내린 꼴: test(\n  "이름",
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
  // class 는 이름과 상관없이 묶음으로 본다(unittest 의 RolesTest 같은 이름). 테스트가 없는 묶음은 어디에도 나오지 않는다
  return match === null || (match[2] === "def" && !match[3].startsWith("test"))
    ? []
    : [{ indent: match[1].length, isGroup: match[2] === "class", name: match[3], groups: [], isSkipped: false }];
}

/**
 * 테스트 파일의 글에서 테스트 이름을 읽습니다. 파서 없이 줄마다 정규식으로 봐요.
 *
 * 한계: 변수, `+`, `${}` 로 만든 이름과 반복문이 만드는 테스트(test.each 포함)는 읽지 못해 수에서 빠집니다.
 * 한 줄에 묶음과 테스트를 같이 쓴 것(describe("a", () => { it("b") }))은 묶음만 읽어요.
 * Python 의 건너뛰기 표시(@pytest.mark.skip)는 읽지 않습니다. 묶음은 들여쓰기로 짐작해서, 들여쓰기가 고르지 않으면 틀릴 수 있어요.
 *
 * @param path - 파일 경로. 확장자로 JS/TS 와 Python 을 가립니다.
 * @param text - 파일의 글.
 */
export function testsOfFile(path: string, text: string): ParsedTest[] {
  const isPython: boolean = PY_FILE.test(path);
  const lines: string[] = codeLinesOf(text, isPython);
  const found: Found[] = lines.flatMap((line: string, index: number): Found[] => (isPython ? pyFound(line) : jsFound(line, lines[index + 1] ?? "")));
  // 지금 줄을 감싼 묶음들. 들여쓰기가 같거나 얕은 줄이 나오면 닫힌 것으로 본다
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

/**
 * 파일이 화면 테스트인지 봅니다. 화면 테스트 도구(Playwright)를 가져오는 줄(import, require)이 있어야 화면 테스트예요.
 * JS/TS 는 저장소에 playwright.config 가 있을 때만 가립니다. 확실하지 않으면 기본 테스트로 둬요.
 * 한계: 도구를 다른 파일(fixtures)에서 다시 내보내 쓰는 파일은 기본 테스트로 보입니다.
 *
 * @param hasConfig - 저장소에 playwright.config 가 있는지.
 */
export function kindOfFile(path: string, text: string, hasConfig: boolean): TestKind {
  const isPython: boolean = PY_FILE.test(path);
  const mark: RegExp | null = isPython ? PY_SCREEN : hasConfig ? JS_SCREEN : null;
  return mark !== null && codeLinesOf(text, isPython).some((line: string): boolean => mark.test(line)) ? TestKind.SCREEN : TestKind.BASIC;
}

// 앞뒤 공백과 이어진 공백만 정리한다. 기호를 지우면 다른 이름이 같아진다
function tidy(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

// 테스트를 가리킬 수 있는 이름들: 이름만, 그리고 묶음을 앞에 이은 것
function keysOf(test: ParsedTest): string[] {
  const joined: string[] = test.groups.length === 0 ? [] : [" › ", " > ", " "].map((mark: string): string => [...test.groups, test.name].join(mark));
  return [...new Set([test.name, ...joined].map(tidy))].filter((key: string): boolean => key !== "");
}

// 보고 줄의 이름. 적힌 그대로를 먼저, 알려진 덧말을 뗀 것을 다음에 본다
function rowKeysOf(row: TestStep): string[] {
  return [tidy(row.name), tidy(row.name.replace(ROW_NOTE, ""))];
}

/**
 * 파일마다 테스트를 읽어 종류와 「하는 일」을 붙입니다.
 * 「하는 일」은 이름이 같은 보고 줄에서만 가져와요. 보고 표에는 파일 칸이 없어서, 같은 이름의 테스트가 둘 이상이면
 * 어느 것의 설명인지 알 수 없으므로 붙이지 않습니다(묶음까지 적은 줄이면 가려져서 붙여요).
 *
 * @param texts - 경로와 파일의 글.
 * @param steps - 보고들에서 읽은 줄. 최근 보고의 것이 앞에 옵니다.
 * @param hasConfig - 저장소에 playwright.config 가 있는지.
 */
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
    // 같은 이름의 줄은 최근 것 하나만 남긴다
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

/** 보고 줄의 「하는 일」을 단계로 나눕니다. */
export function stepsOf(row: TestStep): string[] {
  return row.steps.split(/\s*→\s*/).filter(Boolean);
}
