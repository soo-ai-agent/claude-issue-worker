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

const DOC_FILE_NAME = /\.(md|txt)$/i;
const COMMIT_TYPE = /^([a-z]+)(?:\([^)]*\))?!?:/;
const EXTRA_BLANK_LINES = /\n{3,}/g;
const SHORT_SHA_LENGTH = 7;

export function getCommitSubject(commit: Commit): string {
  return commit.commit.message.split("\n")[0];
}

export function getCommitTypeLabel(subject: string): string {
  const type = COMMIT_TYPE.exec(subject)?.[1];
  return COMMIT_TYPES.find(([name]) => name === type)?.[1] ?? NO_COMMIT_TYPE;
}

export function findTaskNumberText(message: string): string | null {
  const match = TASK_LINE.exec(getCommitBody(message));
  return match === null ? null : `${match[1]}/${match[2]}`;
}

export function getBodyWithoutTask(message: string): string {
  return getCommitBody(message).replace(TASK_LINE, "").replace(EXTRA_BLANK_LINES, "\n\n").trim();
}

export function findCommit(commits: readonly Commit[], sha: string): Commit | undefined {
  const wanted = sha.toLowerCase();
  if (wanted.length < SHORT_SHA_LENGTH) {
    return undefined;
  }
  return commits.find((commit) => commit.sha.startsWith(wanted));
}

export function groupCommits(commits: readonly Commit[]): CommitGroup[] {
  const entries = commits.map((commit, index): CommitEntry => ({ commit: commit, order: index + 1 }));
  const labels: string[] = [...COMMIT_TYPES.map(([, label]) => label), NO_COMMIT_TYPE];
  return labels
    .map((label): CommitGroup => ({
      label: label,
      entries: entries.filter((entry) => getCommitTypeLabel(getCommitSubject(entry.commit)) === label),
    }))
    .filter((group) => group.entries.length > 0);
}

export function isBigCommit(files: readonly CommitFile[]): boolean {
  const codeLines = files
    .filter((file) => !DOC_FILE_NAME.test(file.filename))
    .reduce((total, file) => total + file.additions + file.deletions, 0);
  return codeLines > COMMIT_MAX_LINES;
}

export function hasNoChangedLines(file: CommitFile): boolean {
  return file.patch === undefined && file.additions + file.deletions === 0;
}

export function getCommitsAround(commits: readonly Commit[], sha: string): { previous?: Commit; next?: Commit } {
  const index = commits.findIndex((commit) => commit.sha === sha);
  return index === -1 ? {} : { previous: commits[index - 1], next: commits[index + 1] };
}

export function countChangedLines(files: readonly CommitFile[], key: "additions" | "deletions"): number {
  return files.reduce((total, file) => total + file[key], 0);
}
