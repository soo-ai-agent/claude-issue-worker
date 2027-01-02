import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const CODE_FILE: RegExp = /\.[cm]?[jt]sx?$/; // a.js, a.ts, a.tsx, a.mjs, a.cts
export const DECLARATION_FILE: RegExp = /\.d\.[cm]?ts$/; // types.d.ts, types.d.mts
export const NODE_MODULES_DIR: RegExp = /(^|\/)node_modules\//; // node_modules/react/index.js
const UNPARSED_FILE: RegExp = /\.(vue|svelte|astro|mdx)$/; // App.vue, page.mdx

const TEST_FILE: RegExp = /(\.(test|spec|cy|e2e)|_test)\.[cm]?[jt]sx?$/; // cart.test.ts, login.e2e.ts, cart_test.js
const TEST_DIR: RegExp = /(^|\/)(tests?|spec)\//; // tests/cart.ts, packages/ui/test/button.js
const JEST_TEST_DIR: RegExp = /(^|\/)__tests__\//; // src/__tests__/cart.ts
const TEST_HELPER_DIR: RegExp = /(^|\/)(fixtures?|helpers?|mocks?|__mocks__|utils?|support)\//; // tests/fixtures/data.ts
const SOURCE_DIR: RegExp = /(^|\/)src\//; // src/features/tests/rows.ts, packages/test/src/index.ts

// 눈에 보이지 않는 글자: 줄바꿈, 탭, 폭이 없는 글자, 글의 방향을 뒤집는 글자
const INVISIBLE_CHAR: RegExp = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/;
const MAX_NAME_LENGTH: number = 200;

const MAX_GIT_OUTPUT_BYTES: number = 1024 * 1024 * 1024;

export function getRelativePath(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join("/");
}

export function isInsidePath(relativePath: string): boolean {
  if (relativePath === "" || relativePath === "..") {
    return false;
  }
  return !relativePath.startsWith("../") && !path.isAbsolute(relativePath);
}

export function isTest(file: string): boolean {
  if (TEST_FILE.test(file)) {
    return true;
  }
  if (TEST_HELPER_DIR.test(file)) {
    return false;
  }
  if (JEST_TEST_DIR.test(file)) {
    return true;
  }
  return TEST_DIR.test(file) && !SOURCE_DIR.test(file);
}

// 저장소의 글이 프롬프트의 절 제목, 코드 울타리, 코멘트 표식을 흉내 내지 못하게 막는다
export function isUnsafeText(text: string): boolean {
  if (text.length > MAX_NAME_LENGTH) {
    return true;
  }
  return INVISIBLE_CHAR.test(text) || text.includes("`") || text.includes("<!--");
}

// 링크는 저장소 밖 파일을 가리킬 수 있어 목록에서 뺀다
function isRealFile(absolutePath: string): boolean {
  const stat: fs.Stats | undefined = fs.lstatSync(absolutePath, { throwIfNoEntry: false });
  return stat !== undefined && stat.isFile();
}

export function listFiles(root: string): Set<string> {
  const output: string = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: MAX_GIT_OUTPUT_BYTES,
  });
  const files: Set<string> = new Set();
  for (const file of output.split("\0")) {
    if (file === "" || NODE_MODULES_DIR.test(file)) {
      continue;
    }
    if (isRealFile(path.join(root, file))) {
      files.add(file);
    }
  }
  return files;
}

export function countUnparsedFiles(files: Set<string>): number {
  return [...files].filter((file: string): boolean => UNPARSED_FILE.test(file)).length;
}
