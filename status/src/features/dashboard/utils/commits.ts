import { COMMIT_MAX_LINES, COMMIT_TYPES, NO_COMMIT_TYPE } from "@/config/engine";
import { getCommitBody, TASK_LINE } from "@/features/dashboard/utils/checklist";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

export interface CommitEntry {
  readonly commit: Commit;
  readonly order: number;
}

export interface CommitGroup {
  readonly label: string;
  readonly entries: readonly CommitEntry[];
}

const DOC_FILE_NAME: RegExp = /\.(md|txt)$/i;
const COMMIT_TYPE: RegExp = /^([a-z]+)(?:\([^)]*\))?!?:/;
const EXTRA_BLANK_LINES: RegExp = /\n{3,}/g;
const SHORT_SHA_LENGTH: number = 7;

export function getCommitSubject(commit: Commit): string {
  return commit.commit.message.split("\n")[0];
}

export function getCommitTypeLabel(subject: string): string {
  const type: string | undefined = COMMIT_TYPE.exec(subject)?.[1];
  return COMMIT_TYPES.find(([name]: readonly [string, string]): boolean => name === type)?.[1] ?? NO_COMMIT_TYPE;
}

export function findTaskNumberText(message: string): string | null {
  const match: RegExpExecArray | null = TASK_LINE.exec(getCommitBody(message));
  return match === null ? null : `${match[1]}/${match[2]}`;
}

export function getBodyWithoutTask(message: string): string {
  return getCommitBody(message).replace(TASK_LINE, "").replace(EXTRA_BLANK_LINES, "\n\n").trim();
}

export function findCommit(commits: readonly Commit[], sha: string): Commit | undefined {
  const wanted: string = sha.toLowerCase();
  if (wanted.length < SHORT_SHA_LENGTH) {
    return undefined;
  }
  return commits.find((commit: Commit): boolean => commit.sha.startsWith(wanted));
}

export function groupCommits(commits: readonly Commit[]): CommitGroup[] {
  const entries: CommitEntry[] = commits.map((commit: Commit, index: number): CommitEntry => ({ commit: commit, order: index + 1 }));
  const labels: string[] = [...COMMIT_TYPES.map(([, label]: readonly [string, string]): string => label), NO_COMMIT_TYPE];
  return labels
    .map((label: string): CommitGroup => ({
      label: label,
      entries: entries.filter((entry: CommitEntry): boolean => getCommitTypeLabel(getCommitSubject(entry.commit)) === label),
    }))
    .filter((group: CommitGroup): boolean => group.entries.length > 0);
}

export function isBigCommit(files: readonly CommitFile[]): boolean {
  const codeLines: number = files
    .filter((file: CommitFile): boolean => !DOC_FILE_NAME.test(file.filename))
    .reduce((total: number, file: CommitFile): number => total + file.additions + file.deletions, 0);
  return codeLines > COMMIT_MAX_LINES;
}

export function hasNoChangedLines(file: CommitFile): boolean {
  return file.patch === undefined && file.additions + file.deletions === 0;
}

export function getCommitsAround(commits: readonly Commit[], sha: string): { previous?: Commit; next?: Commit } {
  const index: number = commits.findIndex((commit: Commit): boolean => commit.sha === sha);
  return index === -1 ? {} : { previous: commits[index - 1], next: commits[index + 1] };
}

export function countChangedLines(files: readonly CommitFile[], key: "additions" | "deletions"): number {
  return files.reduce((total: number, file: CommitFile): number => total + file[key], 0);
}
