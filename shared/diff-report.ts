import { countLines, listChangedCommits, listChangedFiles, readFileDiff } from "./diff-report/commits.ts";
import type { ChangedCommit, ChangedFile, LineCounts } from "./diff-report/commits.ts";

interface CommitType {
  type: string;
  label: string;
}

interface CommitGroup extends CommitType {
  commits: ChangedCommit[];
}

export const MAX_COMMIT_LINES: number = 200;
export const MAX_FILE_LINES: number = 120;
const MAX_TOTAL_CHARS: number = 30000;

const NO_TYPE: string = "type 없음";

const COMMIT_TYPES: CommitType[] = [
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

const TYPE_BEFORE_COLON: RegExp = /^([a-z]+)(?:\([^)]*\))?!?:/; // "feat:제목", "fix(cart): 제목", "feat!: 제목"
const CONTROL_CHARS: RegExp = /[\u0000-\u001f\u007f]/g; // 줄바꿈, 탭
const MARKDOWN_CHARS: RegExp = /[&<>`*_[\]#@!|~\\]/g;
const BACKTICKS: RegExp = /`+/g; // "`", "```"
const COMMIT_SHA: RegExp = /^[0-9a-f]{40}$/;

// 커밋 제목과 파일 이름이 마크다운이나 HTML 로 읽히지 않게 한다: "<" → "&#60;"
function escapeText(text: string): string {
  const oneLine: string = text.replace(CONTROL_CHARS, "?");
  return oneLine.replace(MARKDOWN_CHARS, (char: string): string => `&#${char.charCodeAt(0)};`);
}

// 코드 안의 백틱이 코드 칸을 닫지 못하게, 안에 든 가장 긴 백틱보다 길게 만든다
function makeFence(body: string): string {
  const lengths: number[] = [...body.matchAll(BACKTICKS)].map(
    ([backticks]: RegExpExecArray): number => backticks.length,
  );
  const longest: number = Math.max(3, ...lengths);
  return "`".repeat(longest + 1);
}

function formatLineCounts(files: ChangedFile[]): string {
  const { added, removed }: LineCounts = countLines(files);
  return `+${added} −${removed}`;
}

function getCommitType(commit: ChangedCommit): string {
  const match: RegExpExecArray | null = TYPE_BEFORE_COLON.exec(commit.subject);
  if (match === null) {
    return NO_TYPE;
  }
  const isKnown: boolean = COMMIT_TYPES.some(({ type }: CommitType): boolean => type === match[1]);
  return isKnown ? match[1] : NO_TYPE;
}

function groupCommits(commits: ChangedCommit[]): CommitGroup[] {
  const groups: CommitGroup[] = COMMIT_TYPES.map(
    ({ type, label }: CommitType): CommitGroup => ({
      type,
      label,
      commits: commits.filter((commit: ChangedCommit): boolean => getCommitType(commit) === type),
    }),
  );
  return groups.filter((group: CommitGroup): boolean => group.commits.length > 0);
}

function makeSummary(start: string, commits: ChangedCommit[], maxCommitLines: number): string {
  const files: ChangedFile[] = listChangedFiles(start, "HEAD");
  const counts: string = `커밋 ${commits.length}개, 파일 ${files.length}개, ${formatLineCounts(files)}`;
  const typeCounts: string[] = groupCommits(commits).map(
    (group: CommitGroup): string => `${group.type} ${group.commits.length}개`,
  );
  const lines: string[] = [
    "## 바뀐 코드",
    "",
    `엔진이 이번 작업의 커밋에서 뽑은 실제 변경이에요. ${counts}.`,
    "",
    `종류별: ${typeCounts.join(" · ")}`,
    "",
  ];

  const bigCount: number = commits.filter((commit: ChangedCommit): boolean => commit.isBig).length;
  if (bigCount > 0) {
    lines.push(
      `> ⚠ 커밋 ${bigCount}개가 기준(코드 ${maxCommitLines}줄)보다 커요. 할 일과 커밋을 더 잘게 나눠야 해요.`,
      "",
    );
  }
  return lines.join("\n");
}

function makeGroupHead(group: CommitGroup): string {
  const files: ChangedFile[] = group.commits.flatMap((commit: ChangedCommit): ChangedFile[] => commit.files);
  const lines: string[] = [
    `### ${group.type} — ${group.label}`,
    "",
    `커밋 ${group.commits.length}개 · ${formatLineCounts(files)}`,
    "",
  ];
  return lines.join("\n");
}

function makeCommitHead(commit: ChangedCommit, maxCommitLines: number): string {
  const shortSha: string = commit.sha.slice(0, 7);
  const task: string = commit.task === "" ? "" : ` · 할 일 ${commit.task}`;
  const counts: string = `파일 ${commit.files.length}개 · ${formatLineCounts(commit.files)}`;
  const lines: string[] = [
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

function cutDiff(diff: string, maxChars: number): string {
  const firstLines: string = diff.split("\n").slice(0, MAX_FILE_LINES).join("\n");
  if (firstLines.length <= maxChars) {
    return firstLines;
  }
  const lastLineEnd: number = firstLines.lastIndexOf("\n", maxChars);
  return firstLines.slice(0, Math.max(0, lastLineEnd));
}

function makeFileSection(commit: ChangedCommit, file: ChangedFile, maxChars: number): string {
  const open: string = commit.isBig || file.isDocument ? "" : " open";
  const count: string = file.isBinary ? "바이너리" : formatLineCounts([file]);
  const lines: string[] = [`<details${open}><summary><code>${escapeText(file.path)}</code> ${count}</summary>`, ""];

  if (file.isBinary) {
    lines.push("내용은 싣지 않았어요. 글이 아닌 파일이거나 .gitattributes 가 diff 를 껐어요.", "");
  } else {
    const diff: string = readFileDiff(commit, file);
    const shown: string = cutDiff(diff, maxChars);
    if (shown === "") {
      return "";
    }
    const fence: string = makeFence(shown);
    lines.push(`${fence}diff`, shown, fence, "");
    if (shown !== diff) {
      lines.push("_(변경이 길어 앞부분만 실었어요. 전체는 PR 의 Files 탭에 있어요.)_", "");
    }
  }

  lines.push("</details>", "");
  return lines.join("\n");
}

export function makeDiffReport(start: string, maxCommitLines: number): string {
  const commits: ChangedCommit[] = listChangedCommits(start, maxCommitLines);
  if (commits.length === 0) {
    return "";
  }

  const parts: string[] = [makeSummary(start, commits, maxCommitLines)];
  let leftChars: number = MAX_TOTAL_CHARS;
  let skippedFiles: number = 0;
  for (const group of groupCommits(commits)) {
    parts.push(makeGroupHead(group));
    for (const commit of group.commits) {
      parts.push(makeCommitHead(commit, maxCommitLines));
      for (const file of commit.files) {
        const section: string = leftChars > 0 ? makeFileSection(commit, file, leftChars) : "";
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
    parts.push(`_(변경이 길어 파일 ${skippedFiles}개는 싣지 않았어요. 전체는 PR 의 Files 탭에 있어요.)_\n`);
  }
  return parts.join("\n");
}

if (import.meta.main) {
  const [start = "", maxCommitLines = String(MAX_COMMIT_LINES)]: string[] = process.argv.slice(2);
  if (!COMMIT_SHA.test(start)) {
    console.error("사용법: node diff-report.ts <시작 커밋 sha 40자> [커밋 하나의 기준 줄 수]");
    process.exit(1);
  }
  process.stdout.write(makeDiffReport(start, Number(maxCommitLines)));
}
