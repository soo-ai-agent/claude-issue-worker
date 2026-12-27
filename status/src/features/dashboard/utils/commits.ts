// 커밋 메시지와 바뀐 파일을 읽어 화면에 적을 값을 만든다
import { COMMIT_MAX_LINES, COMMIT_TYPES, NO_COMMIT_TYPE } from "@/config/engine";
import { getCommitBody, TASK_LINE } from "@/features/dashboard/utils/checklist";
import type { Commit, CommitFile } from "@/types/github";

const DOC_FILE_NAME = /\.(md|txt)$/i;
// 예: "feat: 제목", "fix(api): 제목", "refactor!: 제목" 에서 앞의 영어 낱말
const COMMIT_TYPE = /^([a-z]+)(?:\([^)]*\))?!?:/;
const EXTRA_BLANK_LINES = /\n{3,}/g;
const SHORT_SHA_LENGTH = 7;

export function getCommitSubject(commit: Commit): string {
  return commit.commit.message.split("\n")[0];
}

// 예: "fix: 합계를 고침" 이면 "버그 수정"
export function getCommitTypeLabel(subject: string): string {
  const type = COMMIT_TYPE.exec(subject)?.[1];
  const found = COMMIT_TYPES.find(([name]) => name === type);
  return found === undefined ? NO_COMMIT_TYPE : found[1];
}

// 커밋 본문의 "할 일: 2/3" 줄에서 "2/3" 을 읽는다
export function findTaskNumberText(message: string): string | null {
  const match = TASK_LINE.exec(getCommitBody(message));
  return match === null ? null : `${match[1]}/${match[2]}`;
}

export function getBodyWithoutTask(message: string): string {
  const body = getCommitBody(message).replace(TASK_LINE, "");
  return body.replace(EXTRA_BLANK_LINES, "\n\n").trim();
}

// 주소에 적힌 sha 는 앞의 일곱 글자만 있거나 대문자일 수 있다
export function findCommit(commits: Commit[], sha: string): Commit | undefined {
  if (sha.length < SHORT_SHA_LENGTH) {
    return undefined;
  }
  return commits.find((commit) => commit.sha.startsWith(sha.toLowerCase()));
}

interface CommitGroup {
  label: string;
  // order 는 이슈에서 몇 번째 커밋인지다. 1부터 센다
  entries: { commit: Commit; order: number }[];
}

// 엔진이 정한 종류의 차례로 묶는다. 커밋이 없는 종류는 뺀다
export function groupCommits(commits: Commit[]): CommitGroup[] {
  const entries = commits.map((commit, index) => ({ commit, order: index + 1 }));
  const entriesByLabel = Map.groupBy(entries, ({ commit }) =>
    getCommitTypeLabel(getCommitSubject(commit)),
  );
  const labels = [...COMMIT_TYPES.map(([, label]) => label), NO_COMMIT_TYPE];
  const groups: CommitGroup[] = [];
  for (const label of labels) {
    const groupEntries = entriesByLabel.get(label);
    if (groupEntries !== undefined) {
      groups.push({ label, entries: groupEntries });
    }
  }
  return groups;
}

// 문서를 뺀 코드가 엔진이 정한 줄 수보다 많이 바뀌었는지
export function isBigCommit(files: CommitFile[]): boolean {
  let changedLineCount = 0;
  for (const file of files) {
    if (!DOC_FILE_NAME.test(file.filename)) {
      changedLineCount += file.additions + file.deletions;
    }
  }
  return changedLineCount > COMMIT_MAX_LINES;
}

export function hasNoChangedLines(file: CommitFile): boolean {
  return file.patch === undefined && file.additions + file.deletions === 0;
}

export function getCommitsAround(
  commits: Commit[],
  sha: string,
): { previous?: Commit; next?: Commit } {
  const index = commits.findIndex((commit) => commit.sha === sha);
  if (index === -1) {
    return {};
  }
  return { previous: commits[index - 1], next: commits[index + 1] };
}
