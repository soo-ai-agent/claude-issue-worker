import { COMMIT_MAX_LINES, COMMIT_TYPES, NO_COMMIT_TYPE } from "@/config/engine";
import { getCommitBody, TASK_LINE } from "@/features/dashboard/utils/checklist";
import type { Commit } from "@/types/github";
import type { ChangedFile } from "@/types/shared";

const DOC_FILE_NAME: RegExp = /\.(md|txt)$/i;
// 예: "feat: 제목", "fix(api): 제목", "refactor!: 제목" 에서 앞의 영어 낱말
const COMMIT_TYPE: RegExp = /^([a-z]+)(?:\([^)]*\))?!?:/;
const EXTRA_BLANK_LINES: RegExp = /\n{3,}/g;
const SHORT_SHA_LENGTH: number = 7;

export function getCommitSubject(commit: Commit): string {
  return commit.commit.message.split("\n")[0];
}

export function getCommitTypeLabel(subject: string): string {
  const match: RegExpExecArray | null = COMMIT_TYPE.exec(subject);
  const labelByType: Map<string, string> = new Map(COMMIT_TYPES);
  return match === null ? NO_COMMIT_TYPE : (labelByType.get(match[1]) ?? NO_COMMIT_TYPE);
}

export function findTaskNumberText(message: string): string {
  const match: RegExpExecArray | null = TASK_LINE.exec(getCommitBody(message));
  return match === null ? "" : `${match[1]}/${match[2]}`;
}

export function getBodyWithoutTask(message: string): string {
  const body: string = getCommitBody(message).replace(TASK_LINE, "");
  return body.replace(EXTRA_BLANK_LINES, "\n\n").trim();
}

export function findCommit(commits: readonly Commit[], sha: string): Commit | undefined {
  if (sha.length < SHORT_SHA_LENGTH) {
    return undefined;
  }
  return commits.find((commit: Commit): boolean => commit.sha.startsWith(sha.toLowerCase()));
}

export interface CommitEntry {
  commit: Commit;
  order: number;
}

export interface CommitGroup {
  label: string;
  entries: CommitEntry[];
}

export function groupCommits(commits: readonly Commit[]): CommitGroup[] {
  const entries: CommitEntry[] = commits.map((commit: Commit, index: number): CommitEntry => ({ commit, order: index + 1 }));
  const entriesByLabel: Map<string, CommitEntry[]> = Map.groupBy(entries, ({ commit }: CommitEntry): string => getCommitTypeLabel(getCommitSubject(commit)));
  const labels: string[] = [...COMMIT_TYPES.map(([, label]: [string, string]): string => label), NO_COMMIT_TYPE];
  const groups: CommitGroup[] = [];
  for (const label of labels) {
    const groupEntries: CommitEntry[] | undefined = entriesByLabel.get(label);
    if (groupEntries !== undefined) {
      groups.push({ label, entries: groupEntries });
    }
  }
  return groups;
}

export function isBigCommit(files: readonly ChangedFile[]): boolean {
  let changedLineCount: number = 0;
  for (const file of files) {
    if (!DOC_FILE_NAME.test(file.filename)) {
      changedLineCount += file.additions + file.deletions;
    }
  }
  return changedLineCount > COMMIT_MAX_LINES;
}

export function hasNoChangedLines(file: ChangedFile): boolean {
  return file.patch === undefined && file.additions + file.deletions === 0;
}

export interface CommitNeighbors {
  previous?: Commit;
  next?: Commit;
}

export function getCommitsAround(commits: readonly Commit[], sha: string): CommitNeighbors {
  const index: number = commits.findIndex((commit: Commit): boolean => commit.sha === sha);
  return { previous: commits[index - 1], next: commits[index + 1] };
}
