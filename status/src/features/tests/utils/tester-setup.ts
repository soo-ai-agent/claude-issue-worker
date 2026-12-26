import { getFileName, getFolder, isInTestPaths, isPythonTest, isSameTestPaths, makeTestPaths } from "@/features/tests/utils/test-paths";
import type { RepoSurvey } from "@/types/repo-survey";

export interface TesterValues {
  readonly CLAUDE_TEST_COMMAND: string;
  readonly CLAUDE_TEST_PATHS: string;
  readonly CLAUDE_TEST_CAPTURE_DIR?: string;
}

export interface TesterSetting {
  readonly name: keyof TesterValues;
  readonly label: string;
  readonly isRequired: boolean;
}

export const TESTER_SETTINGS: readonly TesterSetting[] = [
  { name: "CLAUDE_TEST_COMMAND", label: "검사 명령", isRequired: true },
  { name: "CLAUDE_TEST_PATHS", label: "테스트 경로", isRequired: true },
  { name: "CLAUDE_TEST_CAPTURE_DIR", label: "캡처 폴더", isRequired: false },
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
const NODE_FILES: readonly string[] = ["package.json", "package-lock.json", "npm-shrinkwrap.json"];
const OTHER_NODE_TOOLS: readonly string[] = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb"];
const PYTHON_FILES: readonly string[] = ["pyproject.toml", "requirements.txt", "setup.py"];
const PYTEST_FILES: readonly string[] = ["pytest.ini", "conftest.py"];
const PYTEST_SECTION: RegExp = /^\s*\[tool\.pytest/m;
const PLAYWRIGHT_CONFIG: RegExp = /^playwright\.config\.[a-z]+$/;
const UNITTEST_FOLDERS: readonly string[] = ["", "tests", "test"];
const NEW_TEST_FOLDER: string = "tests";
const NEW_TEST_PATHS: string = `${NEW_TEST_FOLDER}/*`;
const NO_TESTS_NOTE: string = `테스트 파일을 찾지 못했어요. 테스터가 ${NEW_TEST_FOLDER} 폴더를 새로 만들어요.`;
const NO_IGNORE_FILE_CAUTION: string = "이 저장소에 .gitignore 파일이 없어요. 설치한 파일(node_modules 폴더)이 코드에 섞여 올라가면 테스터가 멈춰요. node_modules 를 적은 .gitignore 파일이 먼저 있어야 해요.";
const PLAYWRIGHT_RUN: string = "npx playwright install --with-deps chromium && npx playwright test";
const PLAYWRIGHT_CAPTURES: string = "test-results";

export function isSameSetting(name: keyof TesterValues, left: string, right: string): boolean {
  if (name === "CLAUDE_TEST_PATHS") {
    return isSameTestPaths(left, right);
  }
  return left.trim() === right.trim();
}

interface PackageFile {
  readonly scripts?: { readonly test?: unknown };
  readonly dependencies?: object;
  readonly devDependencies?: object;
}

interface PackageFacts {
  readonly hasTestScript: boolean;
  readonly hasDependencies: boolean;
}

function readPackageFacts(manifest: string): PackageFacts {
  try {
    const parsed: PackageFile | null = JSON.parse(manifest);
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

interface RepoFacts extends PackageFacts {
  readonly paths: readonly string[];
  readonly manifest: string;
  readonly testPaths: string;
  readonly noTestsNotes: readonly string[];
  readonly matchedFiles: readonly string[];
}

function isInSkippedFolder(path: string): boolean {
  return path.split("/").some((folder: string): boolean => SKIPPED_FOLDERS.includes(folder));
}

function readRepoFacts(survey: RepoSurvey | null): RepoFacts {
  const paths: string[] = (survey?.paths ?? []).filter((path: string): boolean => !isInSkippedFolder(path));
  const manifest: string = survey?.manifest ?? "";
  const foundTestPaths: string = makeTestPaths(paths);
  const testPaths: string = foundTestPaths || NEW_TEST_PATHS;
  return {
    ...readPackageFacts(manifest),
    paths: paths,
    manifest: manifest,
    testPaths: testPaths,
    noTestsNotes: survey !== null && foundTestPaths === "" ? [NO_TESTS_NOTE] : [],
    matchedFiles: paths.filter((path: string): boolean => isInTestPaths(path, testPaths)),
  };
}

function getNpmInstall(paths: readonly string[]): string {
  const hasLockFile: boolean = paths.includes("package-lock.json") || paths.includes("npm-shrinkwrap.json");
  // npm install 이 package-lock.json 을 새로 만들면 테스터가 멈춘다
  return hasLockFile ? "npm ci" : "npm install --no-package-lock";
}

function makeNodeOption(repo: RepoFacts): SetupOption {
  const needsIgnoreFile: boolean = repo.hasDependencies && !repo.paths.includes(".gitignore");
  return {
    id: "node",
    label: "JavaScript/TypeScript — package.json 파일이 있는 프로젝트",
    commandHint: "필요한 것을 설치하고 테스트를 돌려요",
    caution: needsIgnoreFile ? NO_IGNORE_FILE_CAUTION : undefined,
    values: { CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && npm test`, CLAUDE_TEST_PATHS: repo.testPaths },
  };
}

function makeScreenOption(repo: RepoFacts): SetupOption {
  return {
    id: "screen",
    label: "브라우저로 화면을 눌러 보는 테스트 (Playwright)",
    commandHint: "필요한 것과 브라우저를 설치하고, 실제 브라우저로 화면을 눌러 보는 테스트를 돌려요",
    caution: `화면 사진 폴더(${PLAYWRIGHT_CAPTURES})와 node_modules 폴더가 .gitignore 파일에 적혀 있어야 해요. 없으면 사진이 코드에 섞여 올라가 테스터가 멈춰요.`,
    values: { CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && ${PLAYWRIGHT_RUN}`, CLAUDE_TEST_PATHS: repo.testPaths, CLAUDE_TEST_CAPTURE_DIR: PLAYWRIGHT_CAPTURES },
  };
}

function makeNodeAndScreenOption(repo: RepoFacts): SetupOption {
  const screen: SetupOption = makeScreenOption(repo);
  return {
    ...screen,
    id: "node-and-screen",
    label: "기본 테스트와 화면 테스트 둘 다",
    commandHint: "필요한 것을 설치하고, 기본 테스트를 돌린 뒤 실제 브라우저로 화면을 눌러 보는 테스트도 돌려요",
    values: { ...screen.values, CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && npm test && ${PLAYWRIGHT_RUN}` },
  };
}

function addPipInstall(paths: readonly string[], option: SetupOption): SetupOption {
  if (!paths.includes("requirements.txt")) {
    return option;
  }
  return {
    ...option,
    commandHint: `필요한 것을 설치하고 ${option.commandHint}`,
    values: { ...option.values, CLAUDE_TEST_COMMAND: `python3 -m pip install -r requirements.txt && ${option.values.CLAUDE_TEST_COMMAND}` },
  };
}

function makePytestOption(repo: RepoFacts): SetupOption {
  return addPipInstall(repo.paths, {
    id: "python-pytest",
    label: "Python — pytest 를 쓰는 프로젝트",
    commandHint: "pytest 라는 도구로 테스트를 돌려요",
    // 캐시 파일이 남으면 엔진이 그것까지 커밋하려다 멈추므로 -B 와 no:cacheprovider 를 붙인다
    values: { CLAUDE_TEST_COMMAND: "python3 -B -m pytest -p no:cacheprovider", CLAUDE_TEST_PATHS: repo.testPaths },
  });
}

// unittest 는 __init__.py 가 없는 하위 폴더로 내려가지 않는다
function findUnittestFolder(paths: readonly string[]): string | null {
  const tests: string[] = paths.filter(isPythonTest);
  if (tests.length === 0) {
    return NEW_TEST_FOLDER;
  }
  const folder: string = getFolder(tests[0]);
  const isEveryTestFound: boolean = tests.every((path: string): boolean => getFolder(path) === folder && getFileName(path).startsWith("test_"));
  return UNITTEST_FOLDERS.includes(folder) && isEveryTestFound ? folder : null;
}

function getUnittestFolderFlags(folder: string, paths: readonly string[]): string {
  if (folder === "") {
    return "";
  }
  // -t . 은 폴더에 __init__.py 가 있어야 돈다
  return paths.includes(`${folder}/__init__.py`) ? ` -s ${folder} -t .` : ` -s ${folder}`;
}

// unittest 가 테스트를 다 찾지 못하면 0개를 돌리고 통과로 나온다
function findUnittestOption(repo: RepoFacts): SetupOption | null {
  const folder: string | null = findUnittestFolder(repo.paths);
  if (folder === null) {
    return null;
  }
  return addPipInstall(repo.paths, {
    id: "python-unittest",
    label: "Python — 파이썬에 들어 있는 기본 도구(unittest)",
    commandHint: "파이썬에 들어 있는 기본 도구로 테스트를 돌려요",
    values: { CLAUDE_TEST_COMMAND: `python3 -B -m unittest discover${getUnittestFolderFlags(folder, repo.paths)}`, CLAUDE_TEST_PATHS: repo.testPaths },
  });
}

function makeUnknownAdvice(repo: RepoFacts, reasons: readonly string[]): SetupAdvice {
  const options: (SetupOption | null)[] = [makeNodeOption(repo), findUnittestOption(repo), makePytestOption(repo), makeScreenOption(repo)];
  return {
    project: null,
    evidence: [],
    notes: [...reasons, ...repo.noTestsNotes],
    options: options.filter((option: SetupOption | null): option is SetupOption => option !== null),
    matchedFiles: repo.matchedFiles,
  };
}

function pickNodeOptions(repo: RepoFacts, hasPlaywright: boolean): SetupOption[] {
  if (repo.hasTestScript && hasPlaywright) {
    return [makeNodeAndScreenOption(repo), makeNodeOption(repo)];
  }
  if (repo.hasTestScript) {
    return [makeNodeOption(repo)];
  }
  return hasPlaywright ? [makeScreenOption(repo)] : [];
}

function makeNodeAdvice(repo: RepoFacts): SetupAdvice {
  if (OTHER_NODE_TOOLS.some((name: string): boolean => repo.paths.includes(name))) {
    return makeUnknownAdvice(repo, ["npm 이 아닌 도구(pnpm, yarn 같은 것)를 쓰는 저장소라 자동으로 고르지 못했어요. 아래 칸에 직접 적어야 할 수 있어요."]);
  }
  const playwrightConfig: string = repo.paths.find((path: string): boolean => PLAYWRIGHT_CONFIG.test(path)) ?? "";
  const options: SetupOption[] = pickNodeOptions(repo, playwrightConfig !== "");
  const scriptNotes: string[] = repo.hasTestScript ? [] : ["package.json 에 test 스크립트가 없어요. 테스트를 돌리는 방법이 아직 정해지지 않았다는 뜻이에요."];
  if (options.length === 0) {
    return makeUnknownAdvice(repo, scriptNotes);
  }
  return {
    project: "JavaScript(Node)",
    evidence: [...NODE_FILES, playwrightConfig].filter((name: string): boolean => repo.paths.includes(name)),
    notes: [...scriptNotes, ...repo.noTestsNotes],
    options: options,
    matchedFiles: repo.matchedFiles,
  };
}

function makePythonAdvice(repo: RepoFacts): SetupAdvice {
  const pytestFiles: string[] = [...new Set(repo.paths.map(getFileName).filter((name: string): boolean => PYTEST_FILES.includes(name)))];
  const usesPytest: boolean = pytestFiles.length > 0 || PYTEST_SECTION.test(repo.manifest);
  const option: SetupOption | null = usesPytest ? makePytestOption(repo) : findUnittestOption(repo);
  if (option === null) {
    return makeUnknownAdvice(repo, ["파이썬 테스트가 여러 폴더에 있어서 자동으로 고르지 못했어요. 파이썬 기본 도구는 맨 위나 tests 폴더 바로 아래의 테스트만 찾아요."]);
  }
  return {
    project: "Python",
    evidence: [...PYTHON_FILES.filter((name: string): boolean => repo.paths.includes(name)), ...pytestFiles],
    notes: repo.noTestsNotes,
    options: [option],
    matchedFiles: repo.matchedFiles,
  };
}

// 저장소에서 읽은 글을 명령에 끼워 넣으면 남이 쓴 명령이 돌 수 있다
export function makeSetupAdvice(survey: RepoSurvey | null): SetupAdvice {
  const repo: RepoFacts = readRepoFacts(survey);
  if (repo.paths.includes("package.json")) {
    return makeNodeAdvice(repo);
  }
  if (PYTHON_FILES.some((name: string): boolean => repo.paths.includes(name)) || repo.paths.some(isPythonTest)) {
    return makePythonAdvice(repo);
  }
  return makeUnknownAdvice(repo, []);
}
