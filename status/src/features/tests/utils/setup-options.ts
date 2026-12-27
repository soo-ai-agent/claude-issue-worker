// 「빠른 설정」이 추천하는 설정을 만든다. 추천마다 검사 명령과 테스트 경로가 다르다
import { getFileName, getFolder, isPythonTest } from "@/features/tests/utils/test-paths";
import type { TesterValues } from "@/features/tests/utils/tester-settings";

export interface SetupOption {
  id: string;
  label: string;
  // 검사 명령이 하는 일
  commandHint: string;
  // 저장하기 전에 알아야 할 것
  caution?: string;
  values: TesterValues;
}

// 저장소를 읽어 알아낸 것
export interface RepoFacts {
  paths: string[];
  // package.json 이나 pyproject.toml 의 글
  manifest: string;
  hasTestScript: boolean;
  hasDependencies: boolean;
  testPaths: string;
  noTestsNotes: string[];
  // 지금 테스트 경로에 맞는 파일
  matchedFiles: string[];
}

// 테스트가 아직 없는 저장소에서 테스터가 새로 만들 폴더
export const NEW_TEST_FOLDER = "tests";

const PLAYWRIGHT_RUN = "npx playwright install --with-deps chromium && npx playwright test";
const PLAYWRIGHT_CAPTURES = "test-results";
const NO_IGNORE_FILE_CAUTION =
  "이 저장소에 .gitignore 파일이 없어요. 설치한 파일(node_modules 폴더)이 코드에 섞여 올라가면 테스터가 멈춰요. node_modules 를 적은 .gitignore 파일이 먼저 있어야 해요.";

function getNpmInstall(paths: string[]): string {
  const hasLockFile = paths.includes("package-lock.json") || paths.includes("npm-shrinkwrap.json");
  // npm install 이 package-lock.json 을 새로 만들면 테스터가 멈춘다
  return hasLockFile ? "npm ci" : "npm install --no-package-lock";
}

export function makeNodeOption(repo: RepoFacts): SetupOption {
  const needsIgnoreFile = repo.hasDependencies && !repo.paths.includes(".gitignore");
  return {
    id: "node",
    label: "JavaScript/TypeScript — package.json 파일이 있는 프로젝트",
    commandHint: "필요한 것을 설치하고 테스트를 돌려요",
    caution: needsIgnoreFile ? NO_IGNORE_FILE_CAUTION : undefined,
    values: {
      CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && npm test`,
      CLAUDE_TEST_PATHS: repo.testPaths,
    },
  };
}

export function makeScreenOption(repo: RepoFacts): SetupOption {
  return {
    id: "screen",
    label: "브라우저로 화면을 눌러 보는 테스트 (Playwright)",
    commandHint:
      "필요한 것과 브라우저를 설치하고, 실제 브라우저로 화면을 눌러 보는 테스트를 돌려요",
    caution: `화면 사진 폴더(${PLAYWRIGHT_CAPTURES})와 node_modules 폴더가 .gitignore 파일에 적혀 있어야 해요. 없으면 사진이 코드에 섞여 올라가 테스터가 멈춰요.`,
    values: {
      CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && ${PLAYWRIGHT_RUN}`,
      CLAUDE_TEST_PATHS: repo.testPaths,
      CLAUDE_TEST_CAPTURE_DIR: PLAYWRIGHT_CAPTURES,
    },
  };
}

export function makeNodeAndScreenOption(repo: RepoFacts): SetupOption {
  const screen = makeScreenOption(repo);
  return {
    ...screen,
    id: "node-and-screen",
    label: "기본 테스트와 화면 테스트 둘 다",
    commandHint:
      "필요한 것을 설치하고, 기본 테스트를 돌린 뒤 실제 브라우저로 화면을 눌러 보는 테스트도 돌려요",
    values: {
      ...screen.values,
      CLAUDE_TEST_COMMAND: `${getNpmInstall(repo.paths)} && npm test && ${PLAYWRIGHT_RUN}`,
    },
  };
}

export function makePytestOption(repo: RepoFacts): SetupOption {
  return addPipInstall(repo.paths, {
    id: "python-pytest",
    label: "Python — pytest 를 쓰는 프로젝트",
    commandHint: "pytest 라는 도구로 테스트를 돌려요",
    values: {
      // 캐시 파일이 남으면 엔진이 그것까지 커밋하려다 멈추므로 -B 와 no:cacheprovider 를 붙인다
      CLAUDE_TEST_COMMAND: "python3 -B -m pytest -p no:cacheprovider",
      CLAUDE_TEST_PATHS: repo.testPaths,
    },
  });
}

// unittest 가 테스트를 다 찾지 못하면 0개를 돌리고 통과로 나온다. 그런 저장소에는 추천하지 않는다
export function findUnittestOption(repo: RepoFacts): SetupOption | null {
  const folder = findUnittestFolder(repo.paths);
  if (folder === null) {
    return null;
  }
  const folderFlags = getUnittestFolderFlags(folder, repo.paths);
  return addPipInstall(repo.paths, {
    id: "python-unittest",
    label: "Python — 파이썬에 들어 있는 기본 도구(unittest)",
    commandHint: "파이썬에 들어 있는 기본 도구로 테스트를 돌려요",
    values: {
      CLAUDE_TEST_COMMAND: `python3 -B -m unittest discover${folderFlags}`,
      CLAUDE_TEST_PATHS: repo.testPaths,
    },
  });
}

// 테스트가 모두 들어 있는 폴더. 맨 위면 빈 글이다.
// unittest 는 __init__.py 가 없는 하위 폴더로 내려가지 않아서, 한 폴더에 모여 있지 않으면 없다(null)
function findUnittestFolder(paths: string[]): string | null {
  const tests = paths.filter(isPythonTest);
  if (tests.length === 0) {
    return NEW_TEST_FOLDER;
  }
  const folder = getFolder(tests[0]);
  const isEveryTestFound = tests.every(
    (path) => getFolder(path) === folder && getFileName(path).startsWith("test_"),
  );
  const isKnownFolder = ["", "tests", "test"].includes(folder);
  return isKnownFolder && isEveryTestFound ? folder : null;
}

function getUnittestFolderFlags(folder: string, paths: string[]): string {
  if (folder === "") {
    return "";
  }
  // -t . 은 폴더에 __init__.py 가 있어야 돈다
  if (paths.includes(`${folder}/__init__.py`)) {
    return ` -s ${folder} -t .`;
  }
  return ` -s ${folder}`;
}

function addPipInstall(paths: string[], option: SetupOption): SetupOption {
  if (!paths.includes("requirements.txt")) {
    return option;
  }
  return {
    ...option,
    commandHint: `필요한 것을 설치하고 ${option.commandHint}`,
    values: {
      ...option.values,
      CLAUDE_TEST_COMMAND: `python3 -m pip install -r requirements.txt && ${option.values.CLAUDE_TEST_COMMAND}`,
    },
  };
}
