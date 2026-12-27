// 이 파일이 하는 일: 저장소의 파일 목록을 읽고, 파일 이름만 보고 종류(코드, 테스트 등)를 가른다
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const CODE_FILE = /\.[cm]?[jt]sx?$/; // a.js, a.ts, a.tsx, a.mjs, a.cts
const DECLARATION_FILE = /\.d\.[cm]?ts$/; // types.d.ts, types.d.mts
const NODE_MODULES_DIR = /(^|\/)node_modules\//; // node_modules/react/index.js
const UNPARSED_FILE = /\.(vue|svelte|astro|mdx)$/; // App.vue, page.mdx

const TEST_FILE = /(\.(test|spec|cy|e2e)|_test)\.[cm]?[jt]sx?$/; // cart.test.ts, login.e2e.ts, cart_test.js
const TEST_DIR = /(^|\/)(tests?|spec)\//; // tests/cart.ts, packages/ui/test/button.js
const JEST_TEST_DIR = /(^|\/)__tests__\//; // src/__tests__/cart.ts
const TEST_HELPER_DIR = /(^|\/)(fixtures?|helpers?|mocks?|__mocks__|utils?|support)\//; // tests/fixtures/data.ts
const SOURCE_DIR = /(^|\/)src\//; // src/cart.ts, packages/test/src/index.ts

// 눈에 보이지 않는 글자: 줄바꿈, 탭, 폭이 없는 글자, 글의 방향을 뒤집는 글자
const INVISIBLE_CHAR = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/;
const MAX_NAME_LENGTH = 200;

const MAX_GIT_OUTPUT_BYTES = 1024 * 1024 * 1024;

function getRelativePath(root, file) {
  return path.relative(root, file).split(path.sep).join("/");
}

// 저장소 맨 위에서 잰 경로를 받는다. "src/a.ts" 는 안이고 "../a.ts" 는 밖이다
function isInsidePath(relativePath) {
  if (relativePath === "" || relativePath === "..") {
    return false;
  }
  return !relativePath.startsWith("../") && !path.isAbsolute(relativePath);
}

function isTest(file) {
  if (TEST_FILE.test(file)) {
    return true;
  }
  if (TEST_HELPER_DIR.test(file)) {
    return false;
  }
  if (JEST_TEST_DIR.test(file)) {
    return true;
  }
  // src 가 낀 경로의 test 는 기능이나 패키지의 이름이다: src/features/tests/rows.ts, packages/test/src/index.ts
  return TEST_DIR.test(file) && !SOURCE_DIR.test(file);
}

// 저장소의 글이 프롬프트의 절 제목, 코드 울타리, 코멘트 표식을 흉내 내지 못하게 막는다
function isUnsafeText(text) {
  if (text.length > MAX_NAME_LENGTH) {
    return true;
  }
  return INVISIBLE_CHAR.test(text) || text.includes("`") || text.includes("<!--");
}

// lstat 은 심볼릭 링크를 따라가지 않는다. 링크는 저장소 밖 파일을 가리킬 수 있어 목록에서 뺀다
function isRealFile(absolutePath) {
  const stat = fs.lstatSync(absolutePath, { throwIfNoEntry: false });
  return Boolean(stat) && stat.isFile();
}

// git 이 아는 파일과 아직 더하지 않은 새 파일을 모은다. .gitignore 에 걸리는 파일은 빠진다
function listFiles(root) {
  const output = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, maxBuffer: MAX_GIT_OUTPUT_BYTES },
  );
  const files = new Set();
  for (const file of output.toString().split("\0")) {
    if (file === "" || NODE_MODULES_DIR.test(file)) {
      continue;
    }
    if (isRealFile(path.join(root, file))) {
      files.add(file);
    }
  }
  return files;
}

function countUnparsedFiles(files) {
  return [...files].filter((file) => UNPARSED_FILE.test(file)).length;
}

module.exports = {
  CODE_FILE,
  DECLARATION_FILE,
  NODE_MODULES_DIR,
  getRelativePath,
  isInsidePath,
  isTest,
  isUnsafeText,
  listFiles,
  countUnparsedFiles,
};
