import type { RepoSurvey } from "@/types/repo-survey";

export interface TesterValues {
  readonly CLAUDE_TEST_COMMAND: string;
  readonly CLAUDE_TEST_PATHS: string;
  readonly CLAUDE_TEST_CAPTURE_DIR?: string;
}

export const TESTER_SETTING_ROWS: readonly (readonly [keyof TesterValues, string, boolean])[] = [
  ["CLAUDE_TEST_COMMAND", "검사 명령", true],
  ["CLAUDE_TEST_PATHS", "테스트 경로", true],
  ["CLAUDE_TEST_CAPTURE_DIR", "캡처 폴더", false],
];

export interface SetupOption {
  readonly id: string;
  readonly label: string;
  readonly commandHint: string;
  readonly caution?: string;
  readonly values: TesterValues;
}

export interface SetupAdvice {
  readonly project: string | null;
  readonly evidence: readonly string[];
  readonly notes: readonly string[];
  readonly options: readonly SetupOption[];
  readonly matchedFiles: readonly string[];
}

const SKIPPED_FOLDERS: readonly string[] = ["node_modules", ".venv", "venv", "dist", "build"];
const OTHER_NODE_TOOLS: readonly string[] = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb"];
const PYTHON_FILES: readonly string[] = ["pyproject.toml", "requirements.txt", "setup.py"];
const NEW_TEST_FOLDER: string = "tests";
const NEW_TEST_PATHS: string = `${NEW_TEST_FOLDER}/*`;
const NO_TESTS_NOTE: string = `테스트 파일을 찾지 못했어요. 테스터가 ${NEW_TEST_FOLDER} 폴더를 새로 만들어요.`;
const PLAYWRIGHT_RUN: string = "npx playwright install --with-deps chromium && npx playwright test";
const PLAYWRIGHT_CAPTURES: string = "test-results";

function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function getFolder(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

function isPythonTest(path: string): boolean {
  return /^test_.*\.py$/.test(getFileName(path)) || /_test\.py$/.test(path);
}

function isTestFile(path: string): boolean {
  return /(\.(test|spec)|_test)\.[^./]+$/.test(path) || isPythonTest(path) || `/${path}`.includes("/__tests__/");
}

// 엔진(shared/lib.sh 의 is_test_file)은 bash 의 case 로 맞춰서 * 가 / 도 삼킨다
export function isInTestPaths(path: string, patterns: string): boolean {
  return patterns.split(/\s+/).filter(Boolean).some((pattern: string): boolean => (
    new RegExp(`^${pattern.split("*").map((part: string): string => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`).test(path)
  ));
}

export function makeTestPaths(paths: readonly string[]): string {
  const tests: string[] = paths.filter(isTestFile);
  const folders: string[] = [
    ...["tests", "test", "e2e"].filter((folder: string): boolean => tests.some((path: string): boolean => getFolder(path) === folder)).map((folder: string): string => `${folder}/*`),
    ...(tests.some((path: string): boolean => path.startsWith("__tests__/")) ? ["__tests__/*"] : []),
    ...(tests.some((path: string): boolean => path.includes("/__tests__/")) ? ["*/__tests__/*"] : []),
  ];
  const loose: string[] = tests.filter((path: string): boolean => !isInTestPaths(path, folders.join(" ")));
  const files: string[] = [
    ...(loose.some((path: string): boolean => /\.test\.[^./]+$/.test(path)) ? ["*.test.*"] : []),
    ...(loose.some((path: string): boolean => /\.spec\.[^./]+$/.test(path)) ? ["*.spec.*"] : []),
    ...(loose.some((path: string): boolean => /_test\.[^./]+$/.test(path)) ? ["*_test.*"] : []),
    ...(loose.some((path: string): boolean => /^test_.*\.py$/.test(path)) ? ["test_*.py"] : []),
    ...(loose.some((path: string): boolean => /\/test_[^/]*\.py$/.test(path)) ? ["*/test_*.py"] : []),
  ];
  return [...folders, ...files].join(" ");
}

export function isSameSetting(name: keyof TesterValues, left: string, right: string): boolean {
  if (name !== "CLAUDE_TEST_PATHS") {
    return left.trim() === right.trim();
  }
  const makePatternKey = (text: string): string => text.replace(/\*+/g, "*").split(/\s+/).filter(Boolean).sort().join(" ");
  return makePatternKey(left) === makePatternKey(right);
}

interface PackageFacts {
  readonly hasTestScript: boolean;
  readonly hasDependencies: boolean;
}

function readPackageFacts(manifest: string | null): PackageFacts {
  try {
    const parsed = JSON.parse(manifest ?? "") as { scripts?: { test?: unknown }; dependencies?: object; devDependencies?: object } | null;
    const script: unknown = parsed?.scripts?.test;
    return {
      // npm init 이 넣는 빈 test 스크립트는 늘 실패한다
      hasTestScript: typeof script === "string" && script.trim() !== "" && !script.includes("no test specified"),
      hasDependencies: Object.keys({ ...parsed?.dependencies, ...parsed?.devDependencies }).length > 0,
    };
  } catch {
    return { hasTestScript: false, hasDependencies: false };
  }
}

// unittest 는 __init__.py 가 없는 하위 폴더로 내려가지 않는다
function findUnittestFolder(paths: readonly string[]): string | null {
  const tests: string[] = paths.filter(isPythonTest);
  const folders: string[] = [...new Set(tests.map(getFolder))];
  if (folders.length === 0) {
    return NEW_TEST_FOLDER;
  }
  const isFound: boolean = folders.length === 1 && ["", "tests", "test"].includes(folders[0]) && tests.every((path: string): boolean => getFileName(path).startsWith("test_"));
  return isFound ? folders[0] : null;
}

// 저장소에서 읽은 글을 명령에 끼워 넣으면 남이 쓴 명령이 돌 수 있다
export function makeSetupAdvice(survey: RepoSurvey | null): SetupAdvice {
  const paths: readonly string[] = (survey?.paths ?? []).filter((path: string): boolean => (
    !path.split("/").some((folder: string): boolean => SKIPPED_FOLDERS.includes(folder))
  ));
  const manifest: string | null = survey?.manifest ?? null;
  const found: string = makeTestPaths(paths);
  const testPaths: string = found || NEW_TEST_PATHS;
  const noTests: string[] = survey !== null && found === "" ? [NO_TESTS_NOTE] : [];
  const facts: PackageFacts = readPackageFacts(manifest);

  // npm install 이 package-lock.json 을 새로 만들면 테스터가 멈춘다
  const install: string = paths.includes("package-lock.json") || paths.includes("npm-shrinkwrap.json") ? "npm ci" : "npm install --no-package-lock";
  const node: SetupOption = {
    id: "node",
    label: "JavaScript/TypeScript — package.json 파일이 있는 프로젝트",
    commandHint: "필요한 것을 설치하고 테스트를 돌려요",
    ...(survey !== null && facts.hasDependencies && !paths.includes(".gitignore")
      ? { caution: "이 저장소에 .gitignore 파일이 없어요. 설치한 파일(node_modules 폴더)이 코드에 섞여 올라가면 테스터가 멈춰요. node_modules 를 적은 .gitignore 파일이 먼저 있어야 해요." }
      : {}),
    values: { CLAUDE_TEST_COMMAND: `${install} && npm test`, CLAUDE_TEST_PATHS: testPaths },
  };
  const screen: SetupOption = {
    id: "screen",
    label: "브라우저로 화면을 눌러 보는 테스트 (Playwright)",
    commandHint: "필요한 것과 브라우저를 설치하고, 실제 브라우저로 화면을 눌러 보는 테스트를 돌려요",
    caution: `화면 사진 폴더(${PLAYWRIGHT_CAPTURES})와 node_modules 폴더가 .gitignore 파일에 적혀 있어야 해요. 없으면 사진이 코드에 섞여 올라가 테스터가 멈춰요.`,
    values: { CLAUDE_TEST_COMMAND: `${install} && ${PLAYWRIGHT_RUN}`, CLAUDE_TEST_PATHS: testPaths, CLAUDE_TEST_CAPTURE_DIR: PLAYWRIGHT_CAPTURES },
  };
  const both: SetupOption = {
    ...screen,
    id: "node-and-screen",
    label: "기본 테스트와 화면 테스트 둘 다",
    commandHint: "필요한 것을 설치하고, 기본 테스트를 돌린 뒤 실제 브라우저로 화면을 눌러 보는 테스트도 돌려요",
    values: { ...screen.values, CLAUDE_TEST_COMMAND: `${install} && npm test && ${PLAYWRIGHT_RUN}` },
  };
  const pipInstall: string = paths.includes("requirements.txt") ? "python3 -m pip install -r requirements.txt && " : "";
  const pipHint: string = pipInstall === "" ? "" : "필요한 것을 설치하고 ";
  const unittestFolder: string | null = findUnittestFolder(paths);
  // -t . 은 폴더에 __init__.py 가 있어야 돈다
  const folderOption: string = unittestFolder === null || unittestFolder === "" ? "" : ` -s ${unittestFolder}${paths.includes(`${unittestFolder}/__init__.py`) ? " -t ." : ""}`;
  // 캐시 파일이 남으면 엔진이 그것까지 커밋하려다 멈추므로 -B 와 no:cacheprovider 를 붙인다
  const unittest: SetupOption = {
    id: "python-unittest",
    label: "Python — 파이썬에 들어 있는 기본 도구(unittest)",
    commandHint: `${pipHint}파이썬에 들어 있는 기본 도구로 테스트를 돌려요`,
    values: { CLAUDE_TEST_COMMAND: `${pipInstall}python3 -B -m unittest discover${folderOption}`, CLAUDE_TEST_PATHS: testPaths },
  };
  const pytest: SetupOption = {
    id: "python-pytest",
    label: "Python — pytest 를 쓰는 프로젝트",
    commandHint: `${pipHint}pytest 라는 도구로 테스트를 돌려요`,
    values: { CLAUDE_TEST_COMMAND: `${pipInstall}python3 -B -m pytest -p no:cacheprovider`, CLAUDE_TEST_PATHS: testPaths },
  };
  const matchedFiles: string[] = paths.filter((path: string): boolean => isInTestPaths(path, testPaths));
  const choose = (notes: readonly string[]): SetupAdvice => ({
    project: null,
    evidence: [],
    notes: [...notes, ...noTests],
    // unittest 가 테스트를 다 찾지 못하면 0개를 돌리고 통과로 나온다
    options: [node, ...(unittestFolder === null ? [] : [unittest]), pytest, screen],
    matchedFiles: matchedFiles,
  });

  if (paths.includes("package.json")) {
    const hasOtherTool: boolean = OTHER_NODE_TOOLS.some((name: string): boolean => paths.includes(name));
    if (hasOtherTool) {
      return choose(["npm 이 아닌 도구(pnpm, yarn 같은 것)를 쓰는 저장소라 자동으로 고르지 못했어요. 아래 칸에 직접 적어야 할 수 있어요."]);
    }
    const playwright: string | null = paths.find((path: string): boolean => /^playwright\.config\.[a-z]+$/.test(path)) ?? null;
    const options: SetupOption[] = playwright === null
      ? (facts.hasTestScript ? [node] : [])
      : (facts.hasTestScript ? [both, node] : [screen]);
    const noScript: string[] = facts.hasTestScript ? [] : ["package.json 에 test 스크립트가 없어요. 테스트를 돌리는 방법이 아직 정해지지 않았다는 뜻이에요."];
    if (options.length === 0) {
      return choose(noScript);
    }
    return {
      project: "JavaScript(Node)",
      evidence: ["package.json", "package-lock.json", "npm-shrinkwrap.json", ...(playwright === null ? [] : [playwright])].filter((name: string): boolean => paths.includes(name)),
      notes: [...noScript, ...noTests],
      options: options,
      matchedFiles: matchedFiles,
    };
  }
  if (PYTHON_FILES.some((name: string): boolean => paths.includes(name)) || paths.some(isPythonTest)) {
    const pytestFiles: string[] = [...new Set(paths.map(getFileName).filter((name: string): boolean => name === "pytest.ini" || name === "conftest.py"))];
    const usesPytest: boolean = pytestFiles.length > 0 || /^\s*\[tool\.pytest/m.test(manifest ?? "");
    if (!usesPytest && unittestFolder === null) {
      return choose(["파이썬 테스트가 여러 폴더에 있어서 자동으로 고르지 못했어요. 파이썬 기본 도구는 맨 위나 tests 폴더 바로 아래의 테스트만 찾아요."]);
    }
    return {
      project: "Python",
      evidence: [...PYTHON_FILES.filter((name: string): boolean => paths.includes(name)), ...pytestFiles],
      notes: noTests,
      options: [usesPytest ? pytest : unittest],
      matchedFiles: matchedFiles,
    };
  }
  return choose([]);
}
