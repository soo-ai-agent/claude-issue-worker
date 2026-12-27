// 이 파일이 하는 일: 이번 작업의 커밋을 하나씩 읽어, 이슈 코멘트에 붙일 「바뀐 코드」 절을 찍는다
//
//   node diff-report.js <시작 커밋 sha> [커밋 하나에 둘 코드 줄 수의 기준]
const {
  countLines,
  listChangedCommits,
  listChangedFiles,
  readFileDiff,
} = require("./diff-report/commits");

const MAX_COMMIT_LINES = 200;
const MAX_FILE_LINES = 120;
const MAX_TOTAL_CHARS = 30000;

const NO_TYPE = "type 없음";

// 이 순서로 싣는다
const COMMIT_TYPES = [
  { type: "feat", label: "기능 추가" },
  { type: "fix", label: "버그 수정" },
  { type: "refactor", label: "구조 개선" },
  { type: "remove", label: "삭제" },
  { type: "rename", label: "이름 바꾸기" },
  { type: "style", label: "형식" },
  { type: "test", label: "테스트" },
  { type: "docs", label: "문서" },
  { type: "comment", label: "주석" },
  { type: "chore", label: "기타 유지보수" },
  { type: NO_TYPE, label: "제목이 <type>:<제목> 꼴이 아닌 커밋" },
];

const TYPE_BEFORE_COLON = /^([a-z]+)(?:\([^)]*\))?!?:/; // "feat:제목", "fix(cart): 제목", "feat!: 제목"
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g; // 줄바꿈, 탭
const MARKDOWN_CHARS = /[&<>`*_[\]#@!|~\\]/g;
const BACKTICKS = /`+/g; // "`", "```"
const COMMIT_SHA = /^[0-9a-f]{40}$/;
const LINE_LIMIT = /^[1-9]\d{0,5}$/; // "200"

// 커밋 제목과 파일 이름이 마크다운이나 HTML 로 읽히지 않고 글자 그대로 보이게 한다: "<" → "&#60;"
function escapeText(text) {
  const oneLine = text.replace(CONTROL_CHARS, "?");
  return oneLine.replace(MARKDOWN_CHARS, (char) => `&#${char.charCodeAt(0)};`);
}

// 코드 안의 백틱이 코드 칸을 닫지 못하게, 안에 든 가장 긴 백틱보다 하나 더 길게 만든다
function makeFence(body) {
  const lengths = (body.match(BACKTICKS) ?? []).map((backticks) => backticks.length);
  const longest = Math.max(3, ...lengths);
  return "`".repeat(longest + 1);
}

function formatLineCounts(files) {
  const { added, removed } = countLines(files);
  return `+${added} −${removed}`;
}

function getCommitType(commit) {
  const match = TYPE_BEFORE_COLON.exec(commit.subject);
  if (!match) {
    return NO_TYPE;
  }
  const isKnown = COMMIT_TYPES.some(({ type }) => type === match[1]);
  return isKnown ? match[1] : NO_TYPE;
}

function groupCommits(commits) {
  const groups = COMMIT_TYPES.map(({ type, label }) => ({
    type,
    label,
    commits: commits.filter((commit) => getCommitType(commit) === type),
  }));
  return groups.filter((group) => group.commits.length > 0);
}

function makeSummary(start, commits, maxCommitLines) {
  const files = listChangedFiles(start, "HEAD");
  const counts = `커밋 ${commits.length}개, 파일 ${files.length}개, ${formatLineCounts(files)}`;
  const typeCounts = groupCommits(commits).map(
    (group) => `${group.type} ${group.commits.length}개`,
  );
  const lines = [
    "## 바뀐 코드",
    "",
    `엔진이 이번 작업의 커밋에서 뽑은 실제 변경이에요. ${counts}.`,
    "",
    `종류별: ${typeCounts.join(" · ")}`,
    "",
  ];

  const bigCount = commits.filter((commit) => commit.isBig).length;
  if (bigCount > 0) {
    lines.push(
      `> ⚠ 커밋 ${bigCount}개가 기준(코드 ${maxCommitLines}줄)보다 커요. 할 일과 커밋을 더 잘게 나눠야 해요.`,
      "",
    );
  }
  return lines.join("\n");
}

function makeGroupHead(group) {
  const files = group.commits.flatMap((commit) => commit.files);
  const lines = [
    `### ${group.type} — ${group.label}`,
    "",
    `커밋 ${group.commits.length}개 · ${formatLineCounts(files)}`,
    "",
  ];
  return lines.join("\n");
}

function makeCommitHead(commit, maxCommitLines) {
  const shortSha = commit.sha.slice(0, 7);
  const task = commit.task ? ` · 할 일 ${commit.task}` : "";
  const counts = `파일 ${commit.files.length}개 · ${formatLineCounts(commit.files)}`;
  const lines = [
    `#### ${commit.order}. ${escapeText(commit.subject)}`,
    "",
    `\`${shortSha}\`${task} · ${counts}`,
    "",
  ];
  if (commit.isBig) {
    lines.push(
      `> ⚠ 이 커밋은 코드 변경이 ${commit.codeLines}줄이에요(기준 ${maxCommitLines}줄). 할 일을 더 잘게 나눠야 해요.`,
      "",
    );
  }
  return lines.join("\n");
}

// 한도에 맞게 앞부분만 남긴다. 줄 가운데에서 자르지 않으므로, 첫 줄부터 한도를 넘으면 "" 가 된다
function cutDiff(diff, maxChars) {
  const firstLines = diff.split("\n").slice(0, MAX_FILE_LINES).join("\n");
  if (firstLines.length <= maxChars) {
    return firstLines;
  }
  const lastLineEnd = firstLines.lastIndexOf("\n", maxChars);
  return firstLines.slice(0, Math.max(0, lastLineEnd));
}

// 한 줄도 실을 수 없으면 "" 를 돌려준다
function makeFileSection(commit, file, maxChars) {
  const open = commit.isBig || file.isDocument ? "" : " open";
  const count = file.isBinary ? "바이너리" : formatLineCounts([file]);
  const lines = [
    `<details${open}><summary><code>${escapeText(file.path)}</code> ${count}</summary>`,
    "",
  ];

  if (file.isBinary) {
    lines.push("내용은 싣지 않았어요. 글이 아닌 파일이거나 .gitattributes 가 diff 를 껐어요.", "");
  } else {
    const diff = readFileDiff(commit, file);
    const shown = cutDiff(diff, maxChars);
    if (shown === "") {
      return "";
    }
    const fence = makeFence(shown);
    lines.push(`${fence}diff`, shown, fence, "");
    if (shown !== diff) {
      lines.push("_(변경이 길어 앞부분만 실었어요. 전체는 PR 의 Files 탭에 있어요.)_", "");
    }
  }

  lines.push("</details>", "");
  return lines.join("\n");
}

function makeDiffReport(start, maxCommitLines = MAX_COMMIT_LINES) {
  const commits = listChangedCommits(start, maxCommitLines);
  if (commits.length === 0) {
    return "";
  }

  const parts = [makeSummary(start, commits, maxCommitLines)];
  let leftChars = MAX_TOTAL_CHARS;
  let skippedFiles = 0;
  for (const group of groupCommits(commits)) {
    parts.push(makeGroupHead(group));
    for (const commit of group.commits) {
      parts.push(makeCommitHead(commit, maxCommitLines));
      for (const file of commit.files) {
        const section = leftChars > 0 ? makeFileSection(commit, file, leftChars) : "";
        if (section === "") {
          skippedFiles += 1;
        } else {
          leftChars -= section.length;
          parts.push(section);
        }
      }
    }
  }

  if (skippedFiles > 0) {
    parts.push(
      `_(변경이 길어 파일 ${skippedFiles}개는 싣지 않았어요. 전체는 PR 의 Files 탭에 있어요.)_\n`,
    );
  }
  return parts.join("\n");
}

module.exports = { makeDiffReport, MAX_COMMIT_LINES, MAX_FILE_LINES };

if (require.main === module) {
  const start = process.argv[2] ?? "";
  if (!COMMIT_SHA.test(start)) {
    console.error("사용법: node diff-report.js <시작 커밋 sha 40자>");
    process.exit(1);
  }
  const lineLimit = process.argv[3] ?? "";
  const maxCommitLines = LINE_LIMIT.test(lineLimit) ? Number(lineLimit) : MAX_COMMIT_LINES;
  process.stdout.write(makeDiffReport(start, maxCommitLines));
}
