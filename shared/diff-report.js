const { execFileSync } = require("child_process");

const MAX_COMMIT_LINES = 200;
const MAX_FILE_LINES = 120;
const MAX_TOTAL_CHARS = 30000;
const MAX_GIT_OUTPUT_BYTES = 64 * 1024 * 1024;
const NO_TYPE = "type 없음";
const COMMIT_TYPES = [
  ["feat", "기능 추가"], ["fix", "버그 수정"], ["refactor", "구조 개선"], ["remove", "삭제"], ["rename", "이름 바꾸기"],
  ["style", "형식"], ["test", "테스트"], ["docs", "문서"], ["comment", "주석"], ["chore", "기타 유지보수"],
  [NO_TYPE, "제목이 <type>:<제목> 꼴이 아닌 커밋"],
];
const TYPE_BEFORE_COLON = /^([a-z]+)(?:\([^)]*\))?!?:/;
const TASK_LINE = /^할 일: *(\d+\/\d+) *$/m;
const DOCUMENT_FILE = /\.(md|txt)$/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const MARKDOWN_CHARS = /[&<>`*_[\]#@!|~\\]/g;
const CR_INSIDE_LINE = /\r(?!\n)/g;

function runGit(args) {
  return execFileSync("git", ["--literal-pathspecs", "-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer: MAX_GIT_OUTPUT_BYTES });
}

function escapeText(text) {
  return text.replace(CONTROL_CHARS, "?").replace(MARKDOWN_CHARS, (char) => `&#${char.charCodeAt(0)};`);
}

function makeFence(body) {
  const longest = Math.max(3, ...(body.match(/`+/g) ?? []).map((backticks) => backticks.length));
  return "`".repeat(longest + 1);
}

function sumLines(files, key) {
  return files.reduce((total, file) => total + (Number(file[key]) || 0), 0);
}

function formatLineCounts(files) {
  return `+${sumLines(files, "added")} −${sumLines(files, "removed")}`;
}

function listChangedFiles(from, to) {
  return runGit(["diff", "--numstat", "-z", "--no-renames", from, to]).split("\0").filter(Boolean).map((entry) => {
    const [added, removed, ...path] = entry.split("\t");
    return { path: path.join("\t"), added, removed, isBinary: added === "-" };
  });
}

function getCommitType(subject) {
  const type = TYPE_BEFORE_COLON.exec(subject)?.[1];
  return COMMIT_TYPES.some(([name]) => name === type) ? type : NO_TYPE;
}

function listCommits(start) {
  const entries = runGit(["log", "--reverse", "--first-parent", "--format=%H%x1f%s%x1f%b%x1e", `${start}..HEAD`]).split("\x1e");
  return entries.map((entry) => entry.replace(/^\n/, "")).filter(Boolean).map((entry) => {
    const [sha, subject, body] = entry.split("\x1f");
    return { sha, subject, type: getCommitType(subject), task: TASK_LINE.exec(body)?.[1] ?? "" };
  });
}

function listChangedCommits(start, maxCommitLines) {
  const commits = listCommits(start).map((commit) => {
    const files = listChangedFiles(`${commit.sha}^`, commit.sha);
    const documents = files.filter((file) => DOCUMENT_FILE.test(file.path));
    const codeFiles = files.filter((file) => !DOCUMENT_FILE.test(file.path));
    const codeLines = sumLines(codeFiles, "added") + sumLines(codeFiles, "removed");
    return { ...commit, files: [...codeFiles, ...documents], codeLines, isBig: codeLines > maxCommitLines };
  });
  return commits.filter((commit) => commit.files.length > 0).map((commit, index) => ({ ...commit, order: index + 1 }));
}

function groupCommits(commits) {
  return COMMIT_TYPES
    .map(([type, label]) => ({ type, label, commits: commits.filter((commit) => commit.type === type) }))
    .filter((group) => group.commits.length > 0);
}

function makeSummary(start, commits, maxCommitLines) {
  const files = listChangedFiles(start, "HEAD");
  const typeCounts = groupCommits(commits).map((group) => `${group.type} ${group.commits.length}개`);
  const summary = `## 바뀐 코드\n\n엔진이 이번 작업의 커밋에서 뽑은 실제 변경이에요. 커밋 ${commits.length}개, 파일 ${files.length}개, ${formatLineCounts(files)}.\n`
    + `\n종류별: ${typeCounts.join(" · ")}\n`;
  const bigCount = commits.filter((commit) => commit.isBig).length;
  if (bigCount === 0) {
    return summary;
  }
  return `${summary}\n> ⚠ 커밋 ${bigCount}개가 기준(코드 ${maxCommitLines}줄)보다 커요. 할 일과 커밋을 더 잘게 나눠야 해요.\n`;
}

function makeCommitHead(commit, maxCommitLines) {
  const task = commit.task ? ` · 할 일 ${commit.task}` : "";
  const head = `#### ${commit.order}. ${escapeText(commit.subject)}\n\n`
    + `\`${commit.sha.slice(0, 7)}\`${task} · 파일 ${commit.files.length}개 · ${formatLineCounts(commit.files)}\n`;
  if (!commit.isBig) {
    return head;
  }
  return `${head}\n> ⚠ 이 커밋은 코드 변경이 ${commit.codeLines}줄이에요(기준 ${maxCommitLines}줄). 할 일을 더 잘게 나눠야 해요.\n`;
}

function readFileDiff(commit, file) {
  // 저장소 설정에 적힌 명령(textconv, 외부 diff)이 엔진에서 돌지 않게 막는다
  const diff = runGit(["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "-U3", `${commit.sha}^`, commit.sha, "--", file.path]);
  const firstChange = diff.indexOf("\n@@") + 1;
  return diff.slice(firstChange).replace(CR_INSIDE_LINE, "␍").trimEnd();
}

function cutDiff(diff, maxChars) {
  const firstLines = diff.split("\n").slice(0, MAX_FILE_LINES).join("\n");
  if (firstLines.length <= maxChars) {
    return firstLines;
  }
  return firstLines.slice(0, Math.max(0, firstLines.lastIndexOf("\n", maxChars)));
}

function makeFileSection(commit, file, maxChars) {
  const open = commit.isBig || DOCUMENT_FILE.test(file.path) ? "" : " open";
  const count = file.isBinary ? "바이너리" : formatLineCounts([file]);
  const head = `<details${open}><summary><code>${escapeText(file.path)}</code> ${count}</summary>\n\n`;
  if (file.isBinary) {
    return `${head}내용은 싣지 않았어요. 글이 아닌 파일이거나 .gitattributes 가 diff 를 껐어요.\n\n</details>\n`;
  }
  const diff = readFileDiff(commit, file);
  const shown = cutDiff(diff, maxChars);
  if (shown === "") {
    return "";
  }
  const fence = makeFence(shown);
  const note = shown === diff ? "" : "\n_(변경이 길어 앞부분만 실었어요. 전체는 PR 의 Files 탭에 있어요.)_\n";
  return `${head}${fence}diff\n${shown}\n${fence}\n${note}\n</details>\n`;
}

function makeDiffReport(start, maxCommitLines = MAX_COMMIT_LINES) {
  const commits = listChangedCommits(start, maxCommitLines);
  if (commits.length === 0) {
    return "";
  }
  const parts = [makeSummary(start, commits, maxCommitLines)];
  let usedChars = 0;
  let skippedFiles = 0;
  for (const group of groupCommits(commits)) {
    const files = group.commits.flatMap((commit) => commit.files);
    parts.push(`### ${group.type} — ${group.label}\n\n커밋 ${group.commits.length}개 · ${formatLineCounts(files)}\n`);
    for (const commit of group.commits) {
      parts.push(makeCommitHead(commit, maxCommitLines));
      for (const file of commit.files) {
        const section = usedChars < MAX_TOTAL_CHARS ? makeFileSection(commit, file, MAX_TOTAL_CHARS - usedChars) : "";
        if (section === "") {
          skippedFiles += 1;
        } else {
          usedChars += section.length;
          parts.push(section);
        }
      }
    }
  }
  if (skippedFiles > 0) {
    parts.push(`_(변경이 길어 파일 ${skippedFiles}개는 싣지 않았어요. 전체는 PR 의 Files 탭에 있어요.)_\n`);
  }
  return parts.join("\n");
}

module.exports = { makeDiffReport, MAX_COMMIT_LINES, MAX_FILE_LINES };

if (require.main === module) {
  const start = process.argv[2] ?? "";
  if (!/^[0-9a-f]{40}$/.test(start)) {
    console.error("사용법: node diff-report.js <시작 커밋 sha 40자>");
    process.exit(1);
  }
  const maxCommitLines = /^[1-9]\d{0,5}$/.test(process.argv[3] ?? "") ? Number(process.argv[3]) : MAX_COMMIT_LINES;
  process.stdout.write(makeDiffReport(start, maxCommitLines));
}
