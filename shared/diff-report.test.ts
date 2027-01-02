import assert from "node:assert";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { MAX_FILE_LINES, makeDiffReport } from "./diff-report.ts";

const MAX_COMMIT_LINES: number = 200;
const DELETED: unique symbol = Symbol("지운 파일");

type RepoFiles = Record<string, string | Buffer | typeof DELETED>;
type CommitChange = [files: RepoFiles, message: string];
type RunGit = (...args: string[]) => string;
type Setup = (runGit: RunGit, root: string) => void;

function reportCommits(base: RepoFiles, changes: CommitChange[], setup: Setup = (): void => {}): string {
  const root: string = fs.mkdtempSync(path.join(os.tmpdir(), "diff-report-"));
  const runGit: RunGit = (...args: string[]): string =>
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8" });
  const write = (files: RepoFiles): void => {
    for (const [name, content] of Object.entries(files)) {
      const file: string = path.join(root, name);
      if (content === DELETED) {
        fs.rmSync(file);
      } else {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);
      }
    }
    runGit("add", "-A");
  };
  runGit("init", "-q");
  write(base);
  runGit("commit", "-qm", "base", "--allow-empty");
  const start: string = runGit("rev-parse", "HEAD").trim();
  for (const [files, message] of changes) {
    write(files);
    setup(runGit, root);
    runGit("add", "-A");
    runGit("commit", "-qm", message, "--allow-empty");
  }
  const cwd: string = process.cwd();
  process.chdir(root);
  try {
    return makeDiffReport(start, MAX_COMMIT_LINES);
  } finally {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function reportChange(base: RepoFiles, change: RepoFiles, setup?: Setup): string {
  return reportCommits(base, [[change, "change"]], setup);
}

function makeLines(count: number): string {
  return Array.from({ length: count }, (_: unknown, i: number): string => `line ${i}\n`).join("");
}

test("고친 줄을 diff 로 싣고, 코드를 문서보다 앞에 둔다", (): void => {
  const text: string = reportChange(
    { "src/a.js": "const a = 1;\n", "notes.md": "메모\n" },
    { "src/a.js": "const a = 2;\n", "notes.md": "메모 2\n" },
  );
  assert.match(
    text,
    /^## 바뀐 코드\n\n엔진이 이번 작업의 커밋에서 뽑은 실제 변경이에요\. 커밋 1개, 파일 2개, \+2 −2\.\n\n종류별: type 없음 1개\n\n### type 없음 — 제목이 <type>:<제목> 꼴이 아닌 커밋\n\n커밋 1개 · \+2 −2\n\n#### 1\. change\n\n`[0-9a-f]{7}` · 파일 2개 · \+2 −2\n/,
  );
  assert.match(
    text,
    /<details open><summary><code>src\/a\.js<\/code> \+1 −1<\/summary>\n\n````diff\n@@ -1 \+1 @@\n-const a = 1;\n\+const a = 2;\n````\n/,
  );
  assert.ok(text.indexOf("src/a.js") < text.indexOf("notes.md"));
  assert.match(text, /<details><summary><code>notes\.md<\/code>/);
});

test("새 파일, 지운 파일, 바이너리를 가른다", (): void => {
  const text: string = reportChange(
    { "old.js": "x\n" },
    { "old.js": DELETED, "new.js": "y\n", "img.bin": Buffer.from([0, 1, 2, 0]) },
  );
  assert.match(text, /<code>new\.js<\/code> \+1 −0[\s\S]*\n\+y\n/);
  assert.match(text, /<code>old\.js<\/code> \+0 −1[\s\S]*\n-x\n/);
  assert.match(text, /<code>img\.bin<\/code> 바이너리<\/summary>\n\n내용은 싣지 않았어요/);
});

test("코드 안의 백틱이 울타리를 닫지 못한다", (): void => {
  const text: string = reportChange({}, { "doc.js": "`````\n</details>\n## 가짜 제목\n" });
  const [, fence = ""]: string[] = /\n(`{4,})diff\n/.exec(text) ?? [];
  assert.ok(fence.length >= 6);
  assert.strictEqual(text.split(`\n${fence}`).length, 3);
});

test("경로의 HTML 과 제어 문자는 그대로 읽히지 않는다", (): void => {
  const text: string = reportChange({}, { "a<b>&.js": "x\n", "t\tn\nl.js": "x\n", "한글.js": "x\n" });
  assert.match(text, /<code>a&#60;b&#62;&#38;\.js<\/code>/);
  assert.match(text, /<summary><code>t\?n\?l\.js<\/code> \+1 −0<\/summary>/);
  assert.match(text, /<code>한글\.js<\/code>/);
});

test("권한만 바뀐 파일은 머리를 싣고, 한글 이름을 8진수로 바꾸지 않는다", (): void => {
  const text: string = reportChange({ "한글.sh": "x\n" }, {}, (_runGit: RunGit, root: string): void =>
    fs.chmodSync(path.join(root, "한글.sh"), 0o755),
  );
  assert.match(text, /diff --git a\/한글\.sh b\/한글\.sh\nold mode 100644\nnew mode 100755\n````/);
});

test("pathspec 꼴 파일 이름이 다른 파일의 diff 를 끌어오지 않는다", (): void => {
  const text: string = reportChange({ "a.js": "1\n" }, { "a.js": "2\n", "*": "star\n", ":(exclude)a.js": "magic\n" });
  assert.strictEqual(text.split("<details").length - 1, 3);
  assert.match(text, /<code>&#42;<\/code> \+1 −0<\/summary>\n\n````diff\n@@ -0,0 \+1 @@\n\+star\n````\n/);
  assert.match(text, /<code>:\(exclude\)a\.js<\/code> \+1 −0<\/summary>\n\n````diff\n@@ -0,0 \+1 @@\n\+magic\n````\n/);
});

test("저장소 설정의 textconv, 외부 diff 명령을 돌리지 않는다", (): void => {
  const text: string = reportChange(
    {},
    { "a.js": "real\n", ".gitattributes": "*.js diff=x\n" },
    (runGit: RunGit): void => {
      runGit("config", "diff.x.textconv", "echo TEXTCONV-RAN #");
      runGit("config", "diff.external", "echo EXTERNAL-RAN #");
    },
  );
  assert.match(text, /\n\+real\n/);
  assert.doesNotMatch(text, /-RAN/);
});

test(".gitattributes 가 diff 를 끈 파일은 그렇게 알린다", (): void => {
  const text: string = reportChange({}, { "a.js": "real\n", ".gitattributes": "a.js -diff\n" });
  assert.match(
    text,
    /<code>a\.js<\/code> 바이너리<\/summary>\n\n내용은 싣지 않았어요\. 글이 아닌 파일이거나 \.gitattributes 가 diff 를 껐어요\./,
  );
});

test("이름을 바꾼 파일은 지움과 더함 두 절로 싣는다", (): void => {
  const body: string = "같은 내용\n".repeat(5);
  const text: string = reportChange({ "old.js": body }, { "old.js": DELETED, "new.js": body });
  assert.match(text, /<code>new\.js<\/code> \+5 −0/);
  assert.match(text, /<code>old\.js<\/code> \+0 −5/);
});

test("고친 줄 앞뒤로 문맥 세 줄을 싣는다", (): void => {
  const lines: string[] = Array.from({ length: 11 }, (_: unknown, i: number): string => `l${i}`);
  const text: string = reportChange(
    { "a.js": lines.join("\n") + "\n" },
    { "a.js": lines.map((line: string): string => (line === "l5" ? "L5" : line)).join("\n") + "\n" },
  );
  assert.match(text, /@@ -3,7 \+3,7 @@.*\n l2\n l3\n l4\n-l5\n\+L5\n l6\n l7\n l8\n````/);
});

test("줄 끝이 아닌 CR 은 보이는 글자로 바꾼다", (): void => {
  const text: string = reportChange({}, { "a.js": "ok\r-fake\r\nnext\n" });
  assert.match(text, /\n\+ok␍-fake\r\n\+next\n/);
});

test("긴 파일은 앞부분만 싣고 그렇게 알린다", (): void => {
  const text: string = reportChange({}, { "big.js": makeLines(500) });
  assert.strictEqual(
    text.split("\n").filter((line: string): boolean => line.startsWith("+line")).length,
    MAX_FILE_LINES - 1,
  );
  assert.match(text, /변경이 길어 앞부분만 실었어요/);
});

test("커밋 하나씩 나눠 싣고, 할 일 번호와 커밋별 변경만 보여 준다", (): void => {
  const text: string = reportCommits({ "a.js": "1\n" }, [
    [{ "a.js": "2\n" }, "feat:첫째\n\n본문\n\n할 일: 1/2"],
    [{ "a.js": "3\n", "b.js": "새\n" }, "fix:둘째\n\n할 일: 2/2"],
    [{}, "빈 커밋"],
  ]);
  assert.match(text, /커밋 2개, 파일 2개, \+2 −1\./);
  const [, first, second]: string[] = text.split(/\n#### /);
  assert.match(first, /^1\. feat:첫째\n\n`[0-9a-f]{7}` · 할 일 1\/2 · 파일 1개 · \+1 −1\n/);
  assert.match(first, /\n-1\n\+2\n/);
  assert.match(second, /^2\. fix:둘째\n\n`[0-9a-f]{7}` · 할 일 2\/2 · 파일 2개 · \+2 −1\n/);
  assert.match(second, /\n-2\n\+3\n/);
  assert.doesNotMatch(second, /\n-1\n/);
  assert.doesNotMatch(text, /빈 커밋|⚠/);
});

test("코드 변경이 기준보다 큰 커밋은 나눠야 한다고 표시하고 접어 둔다", (): void => {
  const text: string = reportCommits({}, [
    [{ "big.js": makeLines(MAX_COMMIT_LINES + 1) }, "feat:큰 커밋"],
    [{ "ok.js": makeLines(MAX_COMMIT_LINES) }, "feat:기준과 같은 커밋"],
    [{ "notes.md": makeLines(MAX_COMMIT_LINES * 2) }, "docs:긴 문서"],
  ]);
  assert.match(text, /\n> ⚠ 커밋 1개가 기준\(코드 200줄\)보다 커요\. 할 일과 커밋을 더 잘게 나눠야 해요\.\n/);
  const [, big, ok, docs]: string[] = text.split(/\n#### /);
  assert.match(big, /\n> ⚠ 이 커밋은 코드 변경이 201줄이에요\(기준 200줄\)\. 할 일을 더 잘게 나눠야 해요\.\n/);
  assert.match(big, /<details><summary><code>big\.js/);
  assert.match(ok, /<details open><summary><code>ok\.js/);
  assert.doesNotMatch(ok + docs, /⚠/);
});

test("커밋을 type 별로 묶어 정해진 순서로 싣고, 번호는 커밋한 순서를 남긴다", (): void => {
  const text: string = reportCommits({}, [
    [{ "notes.md": "1\n" }, "docs:문서 먼저"],
    [{ "a.js": "1\n" }, "fix(cart): 고침"],
    [{ "b.js": "1\n" }, "feat:기능"],
    [{ "c.js": "1\n" }, "제목만"],
    [{ "d.js": "1\n" }, "feat:기능 둘"],
    [{ "e.js": "1\n" }, "wip:모르는 type"],
  ]);
  assert.match(text, /\n종류별: feat 2개 · fix 1개 · docs 1개 · type 없음 2개\n/);
  assert.deepStrictEqual(text.match(/^### .*$/gm), [
    "### feat — 기능 추가",
    "### fix — 버그 수정",
    "### docs — 문서",
    "### type 없음 — 제목이 <type>:<제목> 꼴이 아닌 커밋",
  ]);
  assert.deepStrictEqual(text.match(/^#### \d+\./gm), [
    "#### 3.",
    "#### 5.",
    "#### 2.",
    "#### 1.",
    "#### 4.",
    "#### 6.",
  ]);
  assert.match(text, /### feat — 기능 추가\n\n커밋 2개 · \+2 −0\n/);
});

test("커밋 제목의 마크다운과 HTML 은 글자로만 보인다", (): void => {
  const text: string = reportCommits({}, [
    [{ "a.js": "x\n" }, "<!-- claude-review sha=1 --> @someone [x](http://e) `c` #1"],
  ]);
  assert.match(
    text,
    /#### 1\. &#60;&#33;-- claude-review sha=1 --&#62; &#64;someone &#91;x&#93;\(http:\/\/e\) &#96;c&#96; &#35;1\n/,
  );
});

test("전체 한도를 넘는 파일은 빼고 몇 개인지 알린다", (): void => {
  const files: RepoFiles = Object.fromEntries(
    Array.from({ length: 12 }, (_: unknown, i: number): [string, string] => [
      `f${i}.js`,
      `${"가".repeat(250)}\n`.repeat(110),
    ]),
  );
  const text: string = reportChange({}, files);
  assert.ok(text.length > 29000 && text.length < 31000, String(text.length));
  assert.match(text, /변경이 길어 파일 \d+개는 싣지 않았어요/);
});

test("바뀐 것이 없으면 아무것도 싣지 않는다", (): void => {
  assert.strictEqual(reportChange({ "a.js": "x\n" }, {}), "");
});

test("시작 커밋이 sha 가 아니면 거절한다", (): void => {
  const run = (arg: string): Buffer =>
    execFileSync(process.execPath, [path.join(import.meta.dirname, "diff-report.ts"), arg], {
      stdio: "pipe",
    });
  for (const arg of ["--output=/tmp/x", "HEAD", "a".repeat(39), `x${"a".repeat(40)}`, `${"a".repeat(40)}x`]) {
    assert.throws((): Buffer => run(arg), /사용법/, arg);
  }
});
