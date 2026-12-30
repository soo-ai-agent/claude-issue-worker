export enum TestKind {
  SCREEN = "SCREEN",
  BASIC = "BASIC",
}

export interface ParsedTest {
  name: string;
  groups: string[];
  isSkipped: boolean;
}

interface FoundLine {
  name: string;
  indent: number;
  isGroup: boolean;
  isSkipped: boolean;
}

export function isPythonFile(path: string): boolean {
  return path.endsWith(".py");
}

// ponytail: 변수나 반복문으로 만든 테스트 이름은 읽지 못해 수에서 빠진다
export function readFileTests(path: string, text: string): ParsedTest[] {
  const isPython = isPythonFile(path);
  const lines = getCodeLines(text, isPython);
  const tests: ParsedTest[] = [];
  let openGroups: FoundLine[] = [];

  lines.forEach((line, index) => {
    const nextLine = lines[index + 1] ?? "";
    const found = isPython ? findPythonTest(lines, index) : findJsTest(line, nextLine);
    if (found === null) {
      return;
    }
    openGroups = openGroups.filter((group) => group.indent < found.indent);
    if (found.isGroup) {
      openGroups.push(found);
      return;
    }
    tests.push({
      name: found.name,
      groups: openGroups.map((group) => group.name),
      isSkipped: found.isSkipped || openGroups.some((group) => group.isSkipped),
    });
  });
  return tests;
}

// 맞는 글의 보기: test("합계를 더한다", () => {
//                 describe.skip('쿠폰', () => {
const JS_TEST_CALL =
  /^(\s*)(x?)(describe|test|it)((?:\.\w+)*)\s*\(\s*(["'`])((?:\\.|(?!\5).)*)\5\s*(?:[,)]|$)/;
const ENDS_WITH_OPEN_PAREN = /\(\s*$/;
const ESCAPED_CHAR = /\\(.)/g;
const RUN_WORDS = ["only", "concurrent", "sequential", "slow", "fails", "failing"];
const SKIP_WORDS = ["skip", "todo", "fixme"];

function findJsTest(line: string, nextLine: string): FoundLine | null {
  // prettier 는 긴 테스트 이름을 다음 줄로 내린다
  const isNameOnNextLine = ENDS_WITH_OPEN_PAREN.test(line);
  const match = JS_TEST_CALL.exec(isNameOnNextLine ? line + nextLine.trim() : line);
  if (match === null) {
    return null;
  }
  const [, indent, skipMark, caller, tail, quote, name] = match;
  if (quote === "`" && name.includes("${")) {
    return null;
  }
  const tailWords = tail.split(".").filter((word) => word !== "");
  const isGroup = caller === "describe" || tailWords.includes("describe");
  const isTest = tailWords.every((word) => RUN_WORDS.includes(word) || SKIP_WORDS.includes(word));
  // test.step, test.use 같은 것은 테스트가 아니다
  if (!isGroup && !isTest) {
    return null;
  }
  return {
    name: name.replace(ESCAPED_CHAR, "$1"),
    indent: indent.length,
    isGroup,
    isSkipped: skipMark === "x" || tailWords.some((word) => SKIP_WORDS.includes(word)),
  };
}

// 맞는 글의 보기: def test_total():
//                 class CartTest(unittest.TestCase):
// JS 의 \w 는 영문만 맞아 한글 이름은 \p{L} 로 받는다
const PYTHON_TEST_DEF = /^(\s*)(?:async\s+)?(def|class)\s+([\p{L}\p{N}_]+)\s*[(:]/u;

// 맞는 글의 보기: @pytest.mark.skip(reason="고치는 중")
//                 @unittest.skip("고치는 중")
const PYTHON_SKIP_MARK = /^\s*@(?:\w+\.)*skip\b/;

function findPythonTest(lines: string[], index: number): FoundLine | null {
  const match = PYTHON_TEST_DEF.exec(lines[index]);
  if (match === null) {
    return null;
  }
  const [, indent, keyword, name] = match;
  const isGroup = keyword === "class";
  const isTest = name.startsWith("test");
  if (!isGroup && !isTest) {
    return null;
  }
  return { name, indent: indent.length, isGroup, isSkipped: hasPythonSkipMark(lines, index) };
}

// ponytail: 조건이 붙은 skipif 와 파일 전체를 끄는 pytestmark 는 건너뜀으로 보지 않는다
function hasPythonSkipMark(lines: string[], defIndex: number): boolean {
  // @ 표시는 여러 줄일 수 있어 앞의 def, class 까지 거슬러 찾는다
  const nearest = lines
    .slice(0, defIndex)
    .findLast((line) => PYTHON_SKIP_MARK.test(line) || PYTHON_TEST_DEF.test(line));
  return nearest !== undefined && PYTHON_SKIP_MARK.test(nearest);
}

// 맞는 글의 보기: import { test } from "@playwright/test";
//                 const { chromium } = require("playwright");
const JS_SCREEN_IMPORT =
  /^\s*(?:(?:import\b|\}).*\bfrom\s*|import\s*|(?:const|let|var)\b.*=\s*(?:await\s+import|require)\s*\(\s*)["']@?playwright(?:\/test)?["']/;
// 맞는 글의 보기: from playwright.sync_api import Page
const PYTHON_SCREEN_IMPORT = /^\s*(?:from|import)\s+playwright\b/;

// ponytail: Playwright 를 다른 파일에서 다시 내보내 쓰면 기본 테스트로 보인다
export function getTestKind(path: string, text: string, hasConfig: boolean): TestKind {
  const isPython = isPythonFile(path);
  if (!isPython && !hasConfig) {
    return TestKind.BASIC;
  }
  const screenImport = isPython ? PYTHON_SCREEN_IMPORT : JS_SCREEN_IMPORT;
  const isScreen = getCodeLines(text, isPython).some((line) => screenImport.test(line));
  return isScreen ? TestKind.SCREEN : TestKind.BASIC;
}

// 앞에서부터 견주므로 긴 것을 먼저 둔다
const PYTHON_OPENERS = ['"""', "'''", "#", '"', "'"];
const JS_OPENERS = ["/*", "//", "`", '"', "'"];
const MULTILINE_CLOSERS = ["*/", "`", '"""', "'''"];
const LINE_END = "\n";
// 이 글자 뒤의 / 는 나누기가 아니라 정규식의 시작이다
const CHARS_BEFORE_REGEXP = "(,=:[!&|?{};+-*%~^";

interface ReadState {
  closingMark: string | null;
  previousChar: string;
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

// ponytail: 템플릿 문자열의 ${ } 안에 든 ` 와 정규식의 [ ] 안에 든 / 는 가리지 못한다
function readLine(line: string, start: ReadState, isPython: boolean): ReadState {
  let { closingMark, previousChar } = start;
  let index = 0;
  while (index < line.length) {
    const char = line[index];
    if (closingMark === null) {
      const opener = findOpener(line, index, previousChar, isPython);
      if (opener !== null) {
        closingMark = getClosingMark(opener);
      }
      if (char.trim() !== "") {
        previousChar = char;
      }
      index += opener === null ? 1 : opener.length;
    } else if (line.startsWith(closingMark, index)) {
      index += closingMark.length;
      closingMark = null;
    } else {
      const isEscape = char === "\\" && closingMark !== "*/";
      index += isEscape ? 2 : 1;
    }
  }
  if (closingMark !== null && MULTILINE_CLOSERS.includes(closingMark)) {
    return { closingMark, previousChar };
  }
  return { closingMark: null, previousChar };
}

function findOpener(
  line: string,
  index: number,
  previousChar: string,
  isPython: boolean,
): string | null {
  const openers = isPython ? PYTHON_OPENERS : JS_OPENERS;
  const opener = openers.find((mark) => line.startsWith(mark, index));
  if (opener !== undefined) {
    return opener;
  }
  if (!isPython && line[index] === "/" && CHARS_BEFORE_REGEXP.includes(previousChar)) {
    return "/";
  }
  return null;
}

function getClosingMark(opener: string): string {
  if (opener === "/*") {
    return "*/";
  }
  if (opener === "//" || opener === "#") {
    return LINE_END;
  }
  return opener;
}
