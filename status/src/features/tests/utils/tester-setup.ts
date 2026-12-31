import { findUnittestOption, makeNodeAndScreenOption, makeNodeOption, makePytestOption, makeScreenOption, NEW_TEST_FOLDER } from "@/features/tests/utils/setup-options";
import type { RepoFacts, SetupOption } from "@/features/tests/utils/setup-options";
import { getFileName, isInTestPaths, isPythonTest, makeTestPaths } from "@/features/tests/utils/test-paths";
import type { RepoSurvey } from "@/types/repo-survey";

export interface SetupAdvice {
  project: string | null;
  evidence: string[];
  notes: string[];
  options: SetupOption[];
  matchedFiles: string[];
}

const NODE_FILES: string[] = ["package.json", "package-lock.json", "npm-shrinkwrap.json"];
const OTHER_NODE_TOOLS: string[] = ["pnpm-lock.yaml", "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb"];
const PYTHON_FILES: string[] = ["pyproject.toml", "requirements.txt", "setup.py"];
const PYTEST_FILES: string[] = ["pytest.ini", "conftest.py"];
// 맞는 글의 보기: [tool.pytest.ini_options]
const PYTEST_SECTION: RegExp = /^\s*\[tool\.pytest/m;
// 맞는 글의 보기: playwright.config.ts
const PLAYWRIGHT_CONFIG: RegExp = /^playwright\.config\.[a-z]+$/;

// 저장소에서 읽은 글을 명령에 끼워 넣으면 남이 쓴 명령이 돌 수 있다. 명령은 정해 둔 글로만 만든다
export function makeSetupAdvice(survey: RepoSurvey | null): SetupAdvice {
  const repo: RepoFacts = readRepoFacts(survey);
  const hasPythonFile: boolean = PYTHON_FILES.some((name: string): boolean => repo.paths.includes(name));
  if (repo.paths.includes("package.json")) {
    return makeNodeAdvice(repo);
  }
  if (hasPythonFile || repo.paths.some(isPythonTest)) {
    return makePythonAdvice(repo);
  }
  return makeUnknownAdvice(repo, []);
}

function makeNodeAdvice(repo: RepoFacts): SetupAdvice {
  if (OTHER_NODE_TOOLS.some((name: string): boolean => repo.paths.includes(name))) {
    return makeUnknownAdvice(repo, ["npm 이 아닌 도구(pnpm, yarn 같은 것)를 쓰는 저장소라 자동으로 고르지 못했어요. 아래 칸에 직접 적어야 할 수 있어요."]);
  }
  const notes: string[] = [];
  if (!repo.hasTestScript) {
    notes.push("package.json 에 test 스크립트가 없어요. 테스트를 돌리는 방법이 아직 정해지지 않았다는 뜻이에요.");
  }
  const playwrightConfig: string | undefined = repo.paths.find((path: string): boolean => PLAYWRIGHT_CONFIG.test(path));
  const options: SetupOption[] = pickNodeOptions(repo, playwrightConfig !== undefined);
  if (options.length === 0) {
    return makeUnknownAdvice(repo, notes);
  }

  const evidence: string[] = NODE_FILES.filter((name: string): boolean => repo.paths.includes(name));
  if (playwrightConfig !== undefined) {
    evidence.push(playwrightConfig);
  }
  return {
    project: "JavaScript(Node)",
    evidence,
    notes: [...notes, ...repo.noTestsNotes],
    options,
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
  if (hasPlaywright) {
    return [makeScreenOption(repo)];
  }
  return [];
}

function makePythonAdvice(repo: RepoFacts): SetupAdvice {
  const fileNames: Set<string> = new Set(repo.paths.map(getFileName));
  const pytestFiles: string[] = [...fileNames].filter((name: string): boolean => PYTEST_FILES.includes(name));
  const hasPytest: boolean = pytestFiles.length > 0 || PYTEST_SECTION.test(repo.manifest);
  const option: SetupOption | null = hasPytest ? makePytestOption(repo) : findUnittestOption(repo);
  if (option === null) {
    return makeUnknownAdvice(repo, ["파이썬 테스트가 여러 폴더에 있어서 자동으로 고르지 못했어요. 파이썬 기본 도구는 맨 위나 tests 폴더 바로 아래의 테스트만 찾아요."]);
  }
  const pythonFiles: string[] = PYTHON_FILES.filter((name: string): boolean => repo.paths.includes(name));
  return {
    project: "Python",
    evidence: [...pythonFiles, ...pytestFiles],
    notes: repo.noTestsNotes,
    options: [option],
    matchedFiles: repo.matchedFiles,
  };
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

const SKIPPED_FOLDERS: string[] = ["node_modules", ".venv", "venv", "dist", "build"];

function readRepoFacts(survey: RepoSurvey | null): RepoFacts {
  const allPaths: string[] = survey?.paths ?? [];
  const paths: string[] = allPaths.filter((path: string): boolean => {
    const folders: string[] = path.split("/");
    return !folders.some((folder: string): boolean => SKIPPED_FOLDERS.includes(folder));
  });
  const manifest: string = survey?.manifest ?? "";
  const foundTestPaths: string = makeTestPaths(paths);
  const hasTests: boolean = foundTestPaths !== "";
  const testPaths: string = hasTests ? foundTestPaths : `${NEW_TEST_FOLDER}/*`;
  const noTestsNotes: string[] = [];
  if (survey !== null && !hasTests) {
    noTestsNotes.push(`테스트 파일을 찾지 못했어요. 테스터가 ${NEW_TEST_FOLDER} 폴더를 새로 만들어요.`);
  }
  return {
    ...readPackageFacts(manifest),
    paths,
    manifest,
    testPaths,
    noTestsNotes,
    matchedFiles: paths.filter((path: string): boolean => isInTestPaths(path, testPaths)),
  };
}

interface PackageFile {
  scripts?: { test?: unknown };
  dependencies?: object;
  devDependencies?: object;
}

function readPackageFacts(manifest: string): Pick<RepoFacts, "hasTestScript" | "hasDependencies"> {
  try {
    const packageFile: PackageFile | null = JSON.parse(manifest);
    const packages: {} = { ...packageFile?.dependencies, ...packageFile?.devDependencies };
    return {
      hasTestScript: isRealTestScript(packageFile?.scripts?.test),
      hasDependencies: Object.keys(packages).length > 0,
    };
  } catch {
    return { hasTestScript: false, hasDependencies: false };
  }
}

function isRealTestScript(script: unknown): boolean {
  if (typeof script !== "string" || script.trim() === "") {
    return false;
  }
  // npm init 이 넣는 빈 test 스크립트는 늘 실패한다
  return !script.includes("no test specified");
}
