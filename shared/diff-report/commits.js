const { execFileSync } = require("child_process");

const MAX_GIT_OUTPUT_BYTES = 64 * 1024 * 1024;

// 글에 쓰일 일이 없는 제어 문자로 나눈다
const LOG_FORMAT = "%H%x1f%s%x1f%b%x1e";
const FIELD_SEPARATOR = "\x1f";
const COMMIT_SEPARATOR = "\x1e";

const TASK_LINE = /^할 일: *(\d+\/\d+) *$/m; // 커밋 본문의 「할 일: 1/3」 줄
const DOCUMENT_FILE = /\.(md|txt)$/i; // README.md, notes.txt
const CR_INSIDE_LINE = /\r(?!\n)/g; // 줄 끝이 아닌 CR 은 화면에서 앞 글자를 덮어 다른 코드처럼 보이게 한다

function runGit(args) {
  const safeArgs = [
    // 이름이 「*」 인 파일을 「모든 파일」로 읽지 않게 한다
    "--literal-pathspecs",
    // 한글 파일 이름을 "\355\225\234" 처럼 바꾸지 않게 한다
    "-c",
    "core.quotePath=false",
    ...args,
  ];
  return execFileSync("git", safeArgs, { encoding: "utf8", maxBuffer: MAX_GIT_OUTPUT_BYTES });
}

function listChangedFiles(from, to) {
  const output = runGit(["diff", "--numstat", "-z", "--no-renames", from, to]);
  const entries = output.split("\0").filter(Boolean);
  return entries.map((entry) => {
    // 경로에도 탭이 들 수 있어 나머지를 다시 잇는다
    const [added, removed, ...pathParts] = entry.split("\t");
    const path = pathParts.join("\t");
    return {
      path,
      // 글이 아닌 파일은 줄 수 자리에 "-" 가 온다
      added: Number(added) || 0,
      removed: Number(removed) || 0,
      isBinary: added === "-",
      isDocument: DOCUMENT_FILE.test(path),
    };
  });
}

function countLines(files) {
  let added = 0;
  let removed = 0;
  for (const file of files) {
    added += file.added;
    removed += file.removed;
  }
  return { added, removed };
}

function listCommits(start) {
  const output = runGit([
    "log",
    "--reverse",
    "--first-parent",
    `--format=${LOG_FORMAT}`,
    `${start}..HEAD`,
  ]);
  const entries = output.split(COMMIT_SEPARATOR).map((entry) => entry.replace(/^\n/, ""));
  return entries.filter(Boolean).map((entry) => {
    const [sha, subject, body] = entry.split(FIELD_SEPARATOR);
    const taskLine = TASK_LINE.exec(body);
    return { sha, subject, task: taskLine ? taskLine[1] : "" };
  });
}

function listChangedCommits(start, maxCommitLines) {
  const changedCommits = [];
  for (const commit of listCommits(start)) {
    const files = listChangedFiles(`${commit.sha}^`, commit.sha);
    if (files.length === 0) {
      continue;
    }
    const codeFiles = files.filter((file) => !file.isDocument);
    const documents = files.filter((file) => file.isDocument);
    const { added, removed } = countLines(codeFiles);
    const codeLines = added + removed;
    changedCommits.push({
      ...commit,
      order: changedCommits.length + 1,
      files: [...codeFiles, ...documents],
      codeLines,
      isBig: codeLines > maxCommitLines,
    });
  }
  return changedCommits;
}

function readFileDiff(commit, file) {
  const output = runGit([
    "diff",
    "--no-color",
    // 저장소 설정에 적힌 명령(textconv, 외부 diff)이 엔진에서 돌지 않게 막는다
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "-U3",
    `${commit.sha}^`,
    commit.sha,
    "--",
    file.path,
  ]);
  // 권한만 바뀐 파일은 「@@」 줄이 없다
  const firstChange = output.indexOf("\n@@") + 1;
  return output.slice(firstChange).replace(CR_INSIDE_LINE, "␍").trimEnd();
}

module.exports = { listChangedCommits, listChangedFiles, countLines, readFileDiff };
