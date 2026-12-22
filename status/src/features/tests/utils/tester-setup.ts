/** 테스터 설정 세 칸입니다. 이름은 설정 파일(.github/claude.yml)에 적히는 이름이에요. */
export interface TesterValues {
  readonly CLAUDE_TEST_COMMAND: string;
  readonly CLAUDE_TEST_PATHS: string;
  // 화면 테스트 보기만 채운다. 없으면 이미 적힌 캡처 폴더를 건드리지 않는다
  readonly CLAUDE_TEST_CAPTURE_DIR?: string;
}

/** 테스터 설정 칸의 [이름, 화면에 보일 이름, 꼭 적어야 하는지]입니다. 앞의 둘이 비면 테스터가 멈춰요. */
export const TESTER_SETTING_ROWS: readonly (readonly [keyof TesterValues, string, boolean])[] = [
  ["CLAUDE_TEST_COMMAND", "검사 명령", true],
  ["CLAUDE_TEST_PATHS", "테스트 경로", true],
  ["CLAUDE_TEST_CAPTURE_DIR", "캡처 폴더", false],
];

/** 저장소 기본 브랜치에서 읽은 것입니다. manifest 는 맨 위 package.json(없으면 pyproject.toml)의 글이에요. */
export interface RepoSurvey {
  readonly paths: readonly string[];
  readonly manifest: string | null;
}

/** 버튼 한 번으로 채울 값 한 벌입니다. */
export interface SetupOption {
  readonly id: string;
  readonly label: string;
  // 검사 명령이 무엇을 하는지 한 줄
  readonly commandHint: string;
  // 이 값으로 테스터가 멈추지 않으려면 저장소에 있어야 하는 것
  readonly caution?: string;
  readonly values: TesterValues;
}

export interface SetupAdvice {
  // 알아낸 프로젝트 종류. 알아내지 못했으면 null 이고 options 는 고를 보기예요
  readonly project: string | null;
  // 근거로 삼은 파일 이름
  readonly evidence: readonly string[];
  readonly notes: readonly string[];
  readonly options: readonly SetupOption[];
  // 추천한 테스트 경로에 지금 맞는 파일. 틀린 추천을 사람이 알아채게 화면에 보여 준다
  readonly matched: readonly string[];
}

const SKIPPED_FOLDERS: readonly string[] = ["node_modules", ".venv", "venv", "dist", "build"];
// 맨 위에 있으면 npm 이 아닌 도구를 쓰는 저장소다. npm install 이 실패할 수 있다
const OTHER_NODE_TOOLS: readonly string[] = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb"];
const PYTHON_FILES: readonly string[] = ["pyproject.toml", "requirements.txt", "setup.py"];
const NEW_TEST_FOLDER: string = "tests";
const NEW_TEST_PATHS: string = `${NEW_TEST_FOLDER}/*`;
const NO_TESTS_NOTE: string = `테스트 파일을 찾지 못했어요. 테스터가 ${NEW_TEST_FOLDER} 폴더를 새로 만들어요.`;
const PLAYWRIGHT_RUN: string = "npx playwright install --with-deps chromium && npx playwright test";
// Playwright 가 그림을 남기는 기본 폴더
const PLAYWRIGHT_CAPTURES: string = "test-results";

function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function folderOf(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

function isPythonTest(path: string): boolean {
  return /^test_.*\.py$/.test(baseName(path)) || /_test\.py$/.test(path);
}

// 폴더 이름만으로는 테스트로 보지 않는다. test 라는 폴더에 제품 코드가 들어 있는 저장소가 있다
function isTestFile(path: string): boolean {
  return /(\.(test|spec)|_test)\.[^./]+$/.test(path) || isPythonTest(path) || `/${path}`.includes("/__tests__/");
}

/**
 * 엔진(shared/lib.sh 의 is_test_file)이 무늬를 맞추는 방법과 같습니다. bash 의 case 라서 `*` 가 `/` 도 삼켜요.
 *
 * @param path - 저장소 맨 위에서 본 파일 경로.
 * @param patterns - 띄어쓰기로 나눈 무늬(CLAUDE_TEST_PATHS).
 */
export function matchesTestPaths(path: string, patterns: string): boolean {
  return patterns.split(/\s+/).filter(Boolean).some((pattern: string) => (
    new RegExp(`^${pattern.split("*").map((part: string) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`).test(path)
  ));
}

/**
 * 지금 있는 테스트 파일을 모두 덮는 테스트 경로 무늬입니다. 테스트가 없으면 빈 글자예요.
 *
 * 엔진의 `*` 는 `/` 도 삼켜서 폴더 무늬는 그 아래 전부를 테스트로 만듭니다. 그래서 폴더 무늬는
 * 맨 위 tests, test, e2e 바로 아래에 테스트 파일이 있을 때와 `__tests__` 폴더에만 쓰고, 나머지는 파일 이름 무늬로 덮어요.
 */
export function testPathsOf(paths: readonly string[]): string {
  const tests: string[] = paths.filter(isTestFile);
  const folders: string[] = [
    ...["tests", "test", "e2e"].filter((folder: string) => tests.some((path: string) => folderOf(path) === folder)).map((folder: string) => `${folder}/*`),
    ...(tests.some((path: string) => path.startsWith("__tests__/")) ? ["__tests__/*"] : []),
    ...(tests.some((path: string) => path.includes("/__tests__/")) ? ["*/__tests__/*"] : []),
  ];
  // 폴더 무늬에 안 걸리는 낱개 테스트 파일
  const loose: string[] = tests.filter((path: string) => !matchesTestPaths(path, folders.join(" ")));
  const files: string[] = [
    ...(loose.some((path: string) => /\.test\.[^./]+$/.test(path)) ? ["*.test.*"] : []),
    ...(loose.some((path: string) => /\.spec\.[^./]+$/.test(path)) ? ["*.spec.*"] : []),
    ...(loose.some((path: string) => /_test\.[^./]+$/.test(path)) ? ["*_test.*"] : []),
    ...(loose.some((path: string) => /^test_.*\.py$/.test(path)) ? ["test_*.py"] : []),
    ...(loose.some((path: string) => /\/test_[^/]*\.py$/.test(path)) ? ["*/test_*.py"] : []),
  ];
  return [...folders, ...files].join(" ");
}

/**
 * 설정 값 둘이 엔진에서 같은 뜻인지 봅니다. 테스트 경로는 `**` 와 `*` 가 같고 순서도 상관없어요.
 *
 * @param name - 설정 이름.
 */
export function isSameSetting(name: keyof TesterValues, left: string, right: string): boolean {
  if (name !== "CLAUDE_TEST_PATHS") {
    return left.trim() === right.trim();
  }
  const patterns = (text: string): string => text.replace(/\*+/g, "*").split(/\s+/).filter(Boolean).sort().join(" ");
  return patterns(left) === patterns(right);
}

/** 더 읽을 파일 하나를 고릅니다. 요청을 한 번만 쓰려고 package.json 이 있으면 그것만 읽어요. */
export function manifestPathOf(paths: readonly string[]): string | null {
  if (paths.includes("package.json")) {
    return "package.json";
  }
  return paths.includes("pyproject.toml") ? "pyproject.toml" : null;
}

interface PackageFacts {
  readonly hasTestScript: boolean;
  // 설치할 것이 있으면 node_modules 폴더가 생긴다
  readonly hasDependencies: boolean;
}

function packageFactsOf(manifest: string | null): PackageFacts {
  try {
    const parsed = JSON.parse(manifest ?? "") as { scripts?: { test?: unknown }; dependencies?: object; devDependencies?: object } | null;
    const script: unknown = parsed?.scripts?.test;
    return {
      // npm init 이 넣는 빈 껍데기는 늘 실패하므로 없는 것으로 본다
      hasTestScript: typeof script === "string" && script.trim() !== "" && !script.includes("no test specified"),
      hasDependencies: Object.keys({ ...parsed?.dependencies, ...parsed?.devDependencies }).length > 0,
    };
  } catch {
    return { hasTestScript: false, hasDependencies: false };
  }
}

/**
 * unittest 가 테스트를 찾기 시작할 폴더입니다. 맨 위면 빈 글자, 다 찾지 못하는 배치면 null 이에요.
 *
 * unittest discover 는 `__init__.py` 가 없는 하위 폴더로 내려가지 않고 `test*.py` 만 찾습니다.
 * 그래서 테스트가 맨 위나 tests, test 한 곳의 바로 아래에만 있을 때만 믿어요.
 */
function unittestStartOf(paths: readonly string[]): string | null {
  const tests: string[] = paths.filter(isPythonTest);
  const folders: string[] = [...new Set(tests.map(folderOf))];
  if (folders.length === 0) {
    return NEW_TEST_FOLDER;
  }
  const isFound: boolean = folders.length === 1 && ["", "tests", "test"].includes(folders[0]) && tests.every((path: string) => baseName(path).startsWith("test_"));
  return isFound ? folders[0] : null;
}

/**
 * 저장소를 보고 테스터 설정 값을 추천합니다. 알아내지 못하면 고를 보기를 돌려줘요.
 *
 * 명령은 여기 적힌 고정된 글에서만 만들고, 저장소에서 읽은 글은 끼워 넣지 않습니다.
 * 명령은 저장소에 새 파일을 남기지 않는 꼴이어야 해요. 엔진은 테스터가 검사 명령을 돌린 뒤
 * 남은 파일을 모두 커밋하고, 테스트 경로 밖의 파일이 있으면 멈춥니다(test/test).
 *
 * @param survey - 저장소에서 읽은 것. 읽지 못했으면(오류, 너무 큰 저장소) null 입니다.
 */
export function adviseSetup(survey: RepoSurvey | null): SetupAdvice {
  const paths: readonly string[] = (survey?.paths ?? []).filter((path: string) => (
    !path.split("/").some((folder: string) => SKIPPED_FOLDERS.includes(folder))
  ));
  const manifest: string | null = survey?.manifest ?? null;
  const found: string = testPathsOf(paths);
  const testPaths: string = found || NEW_TEST_PATHS;
  const noTests: string[] = survey !== null && found === "" ? [NO_TESTS_NOTE] : [];
  const facts: PackageFacts = packageFactsOf(manifest);

  // lock 파일이 없을 때 그냥 npm install 을 하면 package-lock.json 이 새로 생겨 테스터가 멈춘다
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
  // 기본 테스트와 화면 테스트가 함께 있는 저장소는 둘 다 돌린다. 화면 테스트만 고르면 기본 테스트가 빠진다
  const both: SetupOption = {
    ...screen,
    id: "node-and-screen",
    label: "기본 테스트와 화면 테스트 둘 다",
    commandHint: "필요한 것을 설치하고, 기본 테스트를 돌린 뒤 실제 브라우저로 화면을 눌러 보는 테스트도 돌려요",
    values: { ...screen.values, CLAUDE_TEST_COMMAND: `${install} && npm test && ${PLAYWRIGHT_RUN}` },
  };
  const pipInstall: string = paths.includes("requirements.txt") ? "python3 -m pip install -r requirements.txt && " : "";
  const pipHint: string = pipInstall === "" ? "" : "필요한 것을 설치하고 ";
  const start: string | null = unittestStartOf(paths);
  // -t . 은 폴더에 __init__.py 가 있어야 돈다
  const where: string = start === null || start === "" ? "" : ` -s ${start}${paths.includes(`${start}/__init__.py`) ? " -t ." : ""}`;
  // -B 와 no:cacheprovider 는 __pycache__ 와 .pytest_cache 를 남기지 않게 한다
  const unittest: SetupOption = {
    id: "python-unittest",
    label: "Python — 파이썬에 들어 있는 기본 도구(unittest)",
    commandHint: `${pipHint}파이썬에 들어 있는 기본 도구로 테스트를 돌려요`,
    values: { CLAUDE_TEST_COMMAND: `${pipInstall}python3 -B -m unittest discover${where}`, CLAUDE_TEST_PATHS: testPaths },
  };
  const pytest: SetupOption = {
    id: "python-pytest",
    label: "Python — pytest 를 쓰는 프로젝트",
    commandHint: `${pipHint}pytest 라는 도구로 테스트를 돌려요`,
    values: { CLAUDE_TEST_COMMAND: `${pipInstall}python3 -B -m pytest -p no:cacheprovider`, CLAUDE_TEST_PATHS: testPaths },
  };
  const matched: string[] = paths.filter((path: string) => matchesTestPaths(path, testPaths));
  const choose = (notes: readonly string[]): SetupAdvice => ({
    project: null,
    evidence: [],
    notes: [...notes, ...noTests],
    // unittest 가 다 찾지 못하는 배치면 보기에서도 뺀다. 0개를 돌리고 통과로 나올 수 있다
    options: [node, ...(start === null ? [] : [unittest]), pytest, screen],
    matched: matched,
  });

  if (paths.includes("package.json")) {
    const otherTool: string | undefined = OTHER_NODE_TOOLS.find((name: string) => paths.includes(name));
    if (otherTool !== undefined) {
      return choose(["npm 이 아닌 도구(pnpm, yarn 같은 것)를 쓰는 저장소라 자동으로 고르지 못했어요. 아래 칸에 직접 적어야 할 수 있어요."]);
    }
    const playwright: string | undefined = paths.find((path: string) => /^playwright\.config\.[a-z]+$/.test(path));
    const options: SetupOption[] = playwright === undefined
      ? (facts.hasTestScript ? [node] : [])
      : (facts.hasTestScript ? [both, node] : [screen]);
    const noScript: string[] = facts.hasTestScript ? [] : ["package.json 에 test 스크립트가 없어요. 테스트를 돌리는 방법이 아직 정해지지 않았다는 뜻이에요."];
    if (options.length === 0) {
      return choose(noScript);
    }
    return {
      project: "JavaScript(Node)",
      evidence: ["package.json", "package-lock.json", "npm-shrinkwrap.json", ...(playwright === undefined ? [] : [playwright])].filter((name: string) => paths.includes(name)),
      notes: [...noScript, ...noTests],
      options: options,
      matched: matched,
    };
  }
  if (PYTHON_FILES.some((name: string) => paths.includes(name)) || paths.some(isPythonTest)) {
    const pytestFiles: string[] = [...new Set(paths.map(baseName).filter((name: string) => name === "pytest.ini" || name === "conftest.py"))];
    const usesPytest: boolean = pytestFiles.length > 0 || /^\s*\[tool\.pytest/m.test(manifest ?? "");
    if (!usesPytest && start === null) {
      return choose(["파이썬 테스트가 여러 폴더에 있어서 자동으로 고르지 못했어요. 파이썬 기본 도구는 맨 위나 tests 폴더 바로 아래의 테스트만 찾아요."]);
    }
    return {
      project: "Python",
      evidence: [...PYTHON_FILES.filter((name: string) => paths.includes(name)), ...pytestFiles],
      notes: noTests,
      options: [usesPytest ? pytest : unittest],
      matched: matched,
    };
  }
  return choose([]);
}
