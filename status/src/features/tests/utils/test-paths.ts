// 「테스트 경로」 설정을 다룬다. 띄어쓰기로 나눈 무늬 여러 개다. 예: tests/* *.test.*

export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function getFolder(path: string): string {
  const lastSlash = path.lastIndexOf("/");
  return lastSlash === -1 ? "" : path.slice(0, lastSlash);
}

// 맞는 글의 보기: test_cart.py
const PYTHON_TEST_NAME = /^test_.*\.py$/;
// 맞는 글의 보기: cart.test.ts, cart.spec.js, cart_test.go
const TEST_NAME = /(\.(test|spec)|_test)\.[^./]+$/;

export function isPythonTest(path: string): boolean {
  return PYTHON_TEST_NAME.test(getFileName(path)) || path.endsWith("_test.py");
}

function isTestFile(path: string): boolean {
  return TEST_NAME.test(path) || isPythonTest(path) || `/${path}`.includes("/__tests__/");
}

function splitPatterns(patterns: string): string[] {
  return patterns.split(/\s+/).filter((pattern) => pattern !== "");
}

const REGEXP_SYMBOLS = /[.+?^${}()|[\]\\]/g;

// 엔진(shared/changed-files.sh 의 is_test_file)은 bash 의 case 로 맞춰서 * 가 / 도 삼킨다
function makePatternMatcher(pattern: string): RegExp {
  const plainParts = pattern.split("*").map((part) => part.replace(REGEXP_SYMBOLS, "\\$&"));
  return new RegExp(`^${plainParts.join(".*")}$`);
}

export function isInTestPaths(path: string, patterns: string): boolean {
  return splitPatterns(patterns).some((pattern) => makePatternMatcher(pattern).test(path));
}

interface PatternRule {
  pattern: string;
  match: RegExp;
}

const FOLDER_RULES: PatternRule[] = [
  { pattern: "tests/*", match: /^tests\/[^/]*$/ },
  { pattern: "test/*", match: /^test\/[^/]*$/ },
  { pattern: "e2e/*", match: /^e2e\/[^/]*$/ },
  { pattern: "__tests__/*", match: /^__tests__\// },
  { pattern: "*/__tests__/*", match: /\/__tests__\// },
];

const FILE_RULES: PatternRule[] = [
  { pattern: "*.test.*", match: /\.test\.[^./]+$/ },
  { pattern: "*.spec.*", match: /\.spec\.[^./]+$/ },
  { pattern: "*_test.*", match: /_test\.[^./]+$/ },
  { pattern: "test_*.py", match: /^test_.*\.py$/ },
  { pattern: "*/test_*.py", match: /\/test_[^/]*\.py$/ },
];

function pickPatterns(rules: PatternRule[], paths: string[]): string[] {
  const usedRules = rules.filter((rule) => paths.some((path) => rule.match.test(path)));
  return usedRules.map((rule) => rule.pattern);
}

// 저장소에 있는 테스트 파일이 모두 맞는 「테스트 경로」를 만든다. 테스트가 없으면 빈 글이다
export function makeTestPaths(paths: string[]): string {
  const tests = paths.filter(isTestFile);
  const folderPatterns = pickPatterns(FOLDER_RULES, tests);
  const testsOutsideFolders = tests.filter(
    (path) => !isInTestPaths(path, folderPatterns.join(" ")),
  );
  const filePatterns = pickPatterns(FILE_RULES, testsOutsideFolders);
  return [...folderPatterns, ...filePatterns].join(" ");
}

// 무늬의 차례와 * 의 개수는 달라도 같은 것으로 본다
export function isSameTestPaths(left: string, right: string): boolean {
  return sortPatterns(left) === sortPatterns(right);
}

function sortPatterns(patterns: string): string {
  const withSingleStars = patterns.replace(/\*+/g, "*");
  return splitPatterns(withSingleStars).sort().join(" ");
}
