// 일꾼 보고 끝에 붙는 「바뀐 코드」 절을 만든다: node diff-report.js <시작 커밋> [커밋 하나의 줄 수 기준]
// Claude 가 쓴 요약이 아니라 엔진이 실제 커밋에서 뽑은 diff 라, 보고와 코드가 어긋나면 여기서 드러난다.
// 커밋 하나씩 보여 준다: 변경이 길다는 것은 할 일과 커밋을 잘게 나누지 못했다는 뜻이라, 자르고 넘어가지 않고 그렇게 표시한다.
const { execFileSync } = require("child_process");

// 커밋 하나의 코드 변경(더한 줄 + 뺀 줄, 문서와 바이너리 제외)이 이 수를 넘으면 「더 잘게 나눠야 해요」로 표시한다
const MAX_COMMIT_LINES = 200;
// ponytail: 줄 수와 글자 수로만 자른다. GitHub 코멘트 한도(65536자)에서 보고(기본 20000자)를 뺀 안쪽이다.
const MAX_FILE_LINES = 120;
const MAX_TOTAL_CHARS = 30000;
const DOC = /\.(md|txt)$/i;
// 커밋 제목의 type 별로 묶어 이 순서로 보여 준다: 동작이 바뀌는 것을 앞에, 문서와 잡일을 뒤에
const TYPES = [
  ["feat", "기능 추가"], ["fix", "버그 수정"], ["refactor", "구조 개선"], ["remove", "삭제"], ["rename", "이름 바꾸기"],
  ["style", "형식"], ["test", "테스트"], ["docs", "문서"], ["comment", "주석"], ["chore", "기타 유지보수"],
];
const NO_TYPE = "type 없음";

function git(args) {
  // 파일 이름은 저장소 글이다: `*` 나 `:(exclude)x` 가 pathspec 으로 읽히지 않게 글자 그대로 받는다
  return execFileSync("git", ["--literal-pathspecs", "-c", "core.quotePath=false", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

// 경로와 커밋 제목은 저장소 글이다: 제어 문자를 빼고, HTML 이나 마크다운(링크, 멘션, 제목, 표식)으로 읽히는 글자를 문자 참조로 바꾼다
function escapeText(text) {
  return text.replace(/[\u0000-\u001f\u007f]/g, "?").replace(/[&<>`*_[\]#@!|~\\]/g, (char) => `&#${char.charCodeAt(0)};`);
}

// 코드 안의 백틱 줄이 울타리를 닫지 못하게, 본문의 가장 긴 백틱 줄보다 길게 친다
function fenceFor(body) {
  const longest = Math.max(3, ...(body.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(longest + 1);
}

function changedFiles(from, to) {
  // -z 출력: "더한 줄\t뺀 줄\t경로\0". 이름을 바꾼 것도 --no-renames 로 지움과 더함으로 나눠 한 꼴로 받는다
  return git(["diff", "--numstat", "-z", "--no-renames", from, to]).split("\0").filter(Boolean).map((entry) => {
    const [added, removed, ...path] = entry.split("\t");
    return { path: path.join("\t"), added, removed, binary: added === "-" };
  });
}

function fileSection(from, to, file, budget, open) {
  const count = file.binary ? "바이너리" : `+${file.added} −${file.removed}`;
  const head = `<details${open && !DOC.test(file.path) ? " open" : ""}><summary><code>${escapeText(file.path)}</code> ${count}</summary>\n\n`;
  if (file.binary) {
    return `${head}내용은 싣지 않았어요. 글이 아닌 파일이거나 .gitattributes 가 diff 를 껐어요.\n\n</details>\n`;
  }
  // 저장소 설정(textconv, 외부 diff)의 명령을 돌리지 않는다. 줄 끝이 아닌 CR 은 GitHub 에서 가짜 줄로 보이므로 글자로 바꾼다
  const diff = git(["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "-U3", from, to, "--", file.path])
    .replace(/\r(?!\n)/g, "␍");
  const lines = diff.slice(Math.max(0, diff.indexOf("\n@@") + 1)).trimEnd().split("\n");
  let shown = lines.slice(0, MAX_FILE_LINES).join("\n");
  let cut = lines.length > MAX_FILE_LINES;
  if (shown.length > budget) {
    shown = shown.slice(0, Math.max(0, shown.lastIndexOf("\n", budget)));
    cut = true;
  }
  if (shown === "") {
    return null;
  }
  const fence = fenceFor(shown);
  const note = cut ? "\n_(변경이 길어 앞부분만 실었어요. 전체는 PR 의 Files 탭에 있어요.)_\n" : "";
  return `${head}${fence}diff\n${shown}\n${fence}\n${note}\n</details>\n`;
}

// 시작 커밋 뒤의 커밋을 오래된 것부터. 일꾼은 merge 를 만들지 않으므로 첫 부모만 따라간다
function commitsSince(start) {
  return git(["log", "--reverse", "--first-parent", "--format=%H%x1f%s%x1f%b%x1e", `${start}..HEAD`]).split("\x1e").map((entry) => {
    const [sha, subject, body] = entry.replace(/^\n/, "").split("\x1f");
    // "feat:제목", "fix(scope): 제목" 꼴에서 type 을 읽는다. 목록에 없는 type 은 「type 없음」으로 모은다
    const type = /^([a-z]+)(?:\([^)]*\))?!?:/.exec(subject ?? "")?.[1];
    return { sha, subject, type: TYPES.some(([name]) => name === type) ? type : NO_TYPE, task: /^할 일: *(\d+\/\d+) *$/m.exec(body ?? "")?.[1] };
  }).filter((commit) => commit.sha);
}

const sum = (files, key) => files.reduce((total, file) => total + (Number(file[key]) || 0), 0);

function report(start, maxCommitLines = MAX_COMMIT_LINES) {
  const commits = commitsSince(start).map((commit) => {
    // 코드를 먼저, 문서(개발일지 따위)를 뒤에 둔다
    const files = changedFiles(`${commit.sha}^`, commit.sha).sort((a, b) => DOC.test(a.path) - DOC.test(b.path));
    const code = files.filter((file) => !DOC.test(file.path));
    const codeLines = sum(code, "added") + sum(code, "removed");
    return { ...commit, files, codeLines, big: codeLines > maxCommitLines };
  }).filter((commit) => commit.files.length > 0);
  if (commits.length === 0) {
    return "";
  }
  const all = changedFiles(start, "HEAD");
  const big = commits.filter((commit) => commit.big).length;
  const parts = [
    `## 바뀐 코드\n\n엔진이 이번 작업의 커밋에서 뽑은 실제 변경이에요. 커밋 ${commits.length}개, 파일 ${all.length}개, +${sum(all, "added")} −${sum(all, "removed")}.\n`
    + `\n종류별: ${[...TYPES.map(([type]) => type), NO_TYPE].map((type) => [type, commits.filter((commit) => commit.type === type).length]).filter(([, count]) => count > 0).map(([type, count]) => `${type} ${count}개`).join(" · ")}\n`
    + (big > 0 ? `\n> ⚠ 커밋 ${big}개가 기준(코드 ${maxCommitLines}줄)보다 커요. 할 일과 커밋을 더 잘게 나눠야 해요.\n` : ""),
  ];
  let used = 0;
  let skipped = 0;
  // 번호는 커밋한 순서다. type 별로 묶어도 무엇을 먼저 했는지 알 수 있다
  commits.forEach((commit, index) => { commit.order = index + 1; });
  for (const [type, label] of [...TYPES, [NO_TYPE, "제목이 <type>:<제목> 꼴이 아닌 커밋"]]) {
    const group = commits.filter((commit) => commit.type === type);
    if (group.length === 0) {
      continue;
    }
    const files = group.flatMap((commit) => commit.files);
    parts.push(`### ${type} — ${label}\n\n커밋 ${group.length}개 · +${sum(files, "added")} −${sum(files, "removed")}\n`);
    for (const commit of group) {
      const task = commit.task ? ` · 할 일 ${commit.task}` : "";
      parts.push(`#### ${commit.order}. ${escapeText(commit.subject)}\n\n\`${commit.sha.slice(0, 7)}\`${task} · 파일 ${commit.files.length}개 · +${sum(commit.files, "added")} −${sum(commit.files, "removed")}\n`
        + (commit.big ? `\n> ⚠ 이 커밋은 코드 변경이 ${commit.codeLines}줄이에요(기준 ${maxCommitLines}줄). 할 일을 더 잘게 나눠야 해요.\n` : ""));
      for (const file of commit.files) {
        // 큰 커밋은 접어 둔다: 읽을 것이 아니라 나눌 것이다
        const section = used < MAX_TOTAL_CHARS ? fileSection(`${commit.sha}^`, commit.sha, file, MAX_TOTAL_CHARS - used, !commit.big) : null;
        if (section === null) {
          skipped += 1;
          continue;
        }
        used += section.length;
        parts.push(section);
      }
    }
  }
  if (skipped > 0) {
    parts.push(`_(변경이 길어 파일 ${skipped}개는 싣지 않았어요. 전체는 PR 의 Files 탭에 있어요.)_\n`);
  }
  return parts.join("\n");
}

module.exports = { report, MAX_COMMIT_LINES, MAX_FILE_LINES, MAX_TOTAL_CHARS };

if (require.main === module) {
  // 시작 커밋은 엔진이 넘긴 sha 뿐이다. 옵션으로 읽히는 값은 받지 않는다
  const start = process.argv[2] ?? "";
  if (!/^[0-9a-f]{40}$/.test(start)) {
    console.error("사용법: node diff-report.js <시작 커밋 sha 40자>");
    process.exit(1);
  }
  // 기준 줄 수는 일꾼 프롬프트에 적는 값과 같아야 해서 엔진이 넘긴다. 숫자가 아니면 기본값을 쓴다
  const limit = /^[1-9]\d{0,5}$/.test(process.argv[3] ?? "") ? Number(process.argv[3]) : MAX_COMMIT_LINES;
  process.stdout.write(report(start, limit));
}
