export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function getFolderPath(path: string): string {
  const lastSlash: number = path.lastIndexOf("/");
  return lastSlash === -1 ? "" : path.slice(0, lastSlash);
}

// 맞는 글의 보기: test_cart.py
const PYTHON_TEST_NAME: RegExp = /^test_.*\.py$/;
// 맞는 글의 보기: cart.test.ts, cart.spec.js, cart_test.go
const TEST_NAME: RegExp = /(\.(test|spec)|_test)\.[^./]+$/;

export function isPythonTest(path: string): boolean {
  return PYTHON_TEST_NAME.test(getFileName(path)) || path.endsWith("_test.py");
}

function isTestFile(path: string): boolean {
  return TEST_NAME.test(path) || isPythonTest(path) || `/${path}`.includes("/__tests__/");
}

function splitPatterns(patterns: string): string[] {
  return patterns.split(/\s+/).filter((pattern: string): boolean => pattern !== "");
}

const REGEXP_SYMBOLS: RegExp = /[.+?^${}()|[\]\\]/g;

// 엔진(shared/changed-files.sh 의 is_test_file)은 bash 의 case 로 맞춰서 * 가 / 도 삼킨다
function makePatternMatcher(pattern: string): RegExp {
  const plainParts: string[] = pattern.split("*").map((part: string): string => part.replace(REGEXP_SYMBOLS, "\\$&"));
  return new RegExp(`^${plainParts.join(".*")}$`);
}

export function isInTestPaths(path: string, patterns: string): boolean {
  return splitPatterns(patterns).some((pattern: string): boolean => makePatternMatcher(pattern).test(path));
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

function pickPatterns(rules: readonly PatternRule[], paths: readonly string[]): string[] {
  const usedRules: PatternRule[] = rules.filter((rule: PatternRule): boolean => paths.some((path: string): boolean => rule.match.test(path)));
  return usedRules.map((rule: PatternRule): string => rule.pattern);
}

export function makeTestPaths(paths: readonly string[]): string {
  const tests: string[] = paths.filter(isTestFile);
  const folderPatterns: string[] = pickPatterns(FOLDER_RULES, tests);
  const testsOutsideFolders: string[] = tests.filter((path: string): boolean => !isInTestPaths(path, folderPatterns.join(" ")));
  const filePatterns: string[] = pickPatterns(FILE_RULES, testsOutsideFolders);
  return [...folderPatterns, ...filePatterns].join(" ");
}

export function isSameTestPaths(left: string, right: string): boolean {
  return sortPatterns(left) === sortPatterns(right);
}

function sortPatterns(patterns: string): string {
  const withSingleStars: string = patterns.replace(/\*+/g, "*");
  return splitPatterns(withSingleStars).sort().join(" ");
}
