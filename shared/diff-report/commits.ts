import { execFileSync } from "node:child_process";

const MAX_GIT_OUTPUT_BYTES: number = 64 * 1024 * 1024;

const LOG_FORMAT: string = "%H%x1f%s%x1f%b%x1e";
const FIELD_SEPARATOR: string = "\x1f";
const COMMIT_SEPARATOR: string = "\x1e";

const TASK_LINE: RegExp = /^할 일: *(\d+\/\d+) *$/m; // 커밋 본문의 「할 일: 1/3」 줄
const DOCUMENT_FILE: RegExp = /\.(md|txt)$/i; // README.md, notes.txt
const CR_INSIDE_LINE: RegExp = /\r(?!\n)/g; // 줄 끝이 아닌 CR 은 화면에서 앞 글자를 덮어 다른 코드처럼 보이게 한다

export interface ChangedFile {
  path: string;
  added: number;
  removed: number;
  isBinary: boolean;
  isDocument: boolean;
}

export interface LineCounts {
  added: number;
  removed: number;
}

interface Commit {
  sha: string;
  subject: string;
  taskText: string;
}

export interface ChangedCommit extends Commit {
  order: number;
  files: ChangedFile[];
  codeLines: number;
  isBig: boolean;
}

function runGit(args: string[]): string {
  const safeArgs: string[] = [
    // 이름이 「*」 인 파일을 「모든 파일」로 읽지 않게 한다
    "--literal-pathspecs",
    // 한글 파일 이름을 "\355\225\234" 처럼 바꾸지 않게 한다
    "-c",
    "core.quotePath=false",
    ...args,
  ];
  return execFileSync("git", safeArgs, { encoding: "utf8", maxBuffer: MAX_GIT_OUTPUT_BYTES });
}

export function listChangedFiles(from: string, to: string): ChangedFile[] {
  const output: string = runGit(["diff", "--numstat", "-z", "--no-renames", from, to]);
  const entries: string[] = output.split("\0").filter(Boolean);
  return entries.map((entry: string): ChangedFile => {
    // 경로에도 탭이 들 수 있어 나머지를 다시 잇는다
    const [added, removed, ...pathParts]: string[] = entry.split("\t");
    const path: string = pathParts.join("\t");
    // 글이 아닌 파일은 줄 수 자리에 "-" 가 온다
    const isBinary: boolean = added === "-";
    return {
      path,
      added: isBinary ? 0 : Number(added),
      removed: isBinary ? 0 : Number(removed),
      isBinary,
      isDocument: DOCUMENT_FILE.test(path),
    };
  });
}

export function countLines(files: ChangedFile[]): LineCounts {
  let added: number = 0;
  let removed: number = 0;
  for (const file of files) {
    added += file.added;
    removed += file.removed;
  }
  return { added, removed };
}

function listCommits(start: string): Commit[] {
  const output: string = runGit(["log", "--reverse", "--first-parent", `--format=${LOG_FORMAT}`, `${start}..HEAD`]);
  const entries: string[] = output.split(COMMIT_SEPARATOR).map((entry: string): string => entry.trimStart());
  return entries.filter(Boolean).map((entry: string): Commit => {
    const [sha, subject, body]: string[] = entry.split(FIELD_SEPARATOR);
    const taskLine: RegExpExecArray | null = TASK_LINE.exec(body);
    const taskText: string = taskLine === null ? "" : ` · 할 일 ${taskLine[1]}`;
    return { sha, subject, taskText };
  });
}

export function listChangedCommits(start: string, maxCommitLines: number): ChangedCommit[] {
  const changedCommits: ChangedCommit[] = [];
  for (const commit of listCommits(start)) {
    const files: ChangedFile[] = listChangedFiles(`${commit.sha}^`, commit.sha);
    if (files.length === 0) {
      continue;
    }
    const codeFiles: ChangedFile[] = files.filter((file: ChangedFile): boolean => !file.isDocument);
    const documents: ChangedFile[] = files.filter((file: ChangedFile): boolean => file.isDocument);
    const { added, removed }: LineCounts = countLines(codeFiles);
    const codeLines: number = added + removed;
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

export function readFileDiff(commit: ChangedCommit, file: ChangedFile): string {
  const output: string = runGit([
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
  const firstChange: number = output.indexOf("\n@@") + 1;
  return output.slice(firstChange).replace(CR_INSIDE_LINE, "␍").trimEnd();
}
