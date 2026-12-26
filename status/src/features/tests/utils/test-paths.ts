export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function getFolder(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

export function isPythonTest(path: string): boolean {
  return /^test_.*\.py$/.test(getFileName(path)) || /_test\.py$/.test(path);
}

function isTestFile(path: string): boolean {
  return /(\.(test|spec)|_test)\.[^./]+$/.test(path) || isPythonTest(path) || `/${path}`.includes("/__tests__/");
}

function splitPatterns(patterns: string): string[] {
  return patterns.split(/\s+/).filter(Boolean);
}

// 엔진(shared/lib.sh 의 is_test_file)은 bash 의 case 로 맞춰서 * 가 / 도 삼킨다
function makePatternMatcher(pattern: string): RegExp {
  const plainParts: string[] = pattern.split("*").map((part: string): string => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${plainParts.join(".*")}$`);
}

export function isInTestPaths(path: string, patterns: string): boolean {
  return splitPatterns(patterns).some((pattern: string): boolean => makePatternMatcher(pattern).test(path));
}

interface PatternRule {
  readonly pattern: string;
  readonly match: RegExp;
}

const FOLDER_RULES: readonly PatternRule[] = [
  { pattern: "tests/*", match: /^tests\/[^/]*$/ },
  { pattern: "test/*", match: /^test\/[^/]*$/ },
  { pattern: "e2e/*", match: /^e2e\/[^/]*$/ },
  { pattern: "__tests__/*", match: /^__tests__\// },
  { pattern: "*/__tests__/*", match: /\/__tests__\// },
];

const FILE_RULES: readonly PatternRule[] = [
  { pattern: "*.test.*", match: /\.test\.[^./]+$/ },
  { pattern: "*.spec.*", match: /\.spec\.[^./]+$/ },
  { pattern: "*_test.*", match: /_test\.[^./]+$/ },
  { pattern: "test_*.py", match: /^test_.*\.py$/ },
  { pattern: "*/test_*.py", match: /\/test_[^/]*\.py$/ },
];

function pickPatterns(rules: readonly PatternRule[], paths: readonly string[]): string[] {
  return rules
    .filter((rule: PatternRule): boolean => paths.some((path: string): boolean => rule.match.test(path)))
    .map((rule: PatternRule): string => rule.pattern);
}

export function makeTestPaths(paths: readonly string[]): string {
  const tests: string[] = paths.filter(isTestFile);
  const folderPatterns: string[] = pickPatterns(FOLDER_RULES, tests);
  const testsOutsideFolders: string[] = tests.filter((path: string): boolean => !isInTestPaths(path, folderPatterns.join(" ")));
  return [...folderPatterns, ...pickPatterns(FILE_RULES, testsOutsideFolders)].join(" ");
}

function sortPatterns(patterns: string): string {
  return splitPatterns(patterns.replace(/\*+/g, "*")).sort().join(" ");
}

export function isSameTestPaths(left: string, right: string): boolean {
  return sortPatterns(left) === sortPatterns(right);
}
