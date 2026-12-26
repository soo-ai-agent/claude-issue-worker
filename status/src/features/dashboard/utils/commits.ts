import { COMMIT_MAX_LINES, COMMIT_TYPES, NO_COMMIT_TYPE } from "@/config/engine";
import { bodyOfCommitMessage, TASK_LINE } from "@/features/dashboard/utils/checklist";
import type { Commit } from "@/types/github/commit";
import type { CommitFile } from "@/types/github/commit-file";

export interface CommitEntry {
  readonly commit: Commit;
  // 커밋한 순서. 1부터
  readonly order: number;
}

export interface CommitGroup {
  // 종류의 이름. 예: "기능 추가", "type 없음"
  readonly label: string;
  readonly entries: readonly CommitEntry[];
}

const DOC: RegExp = /\.(md|txt)$/i;

export function subjectOfCommit(commit: Commit): string {
  return commit.commit.message.split("\n")[0];
}

/**
 * 커밋 제목("feat:제목", "fix(scope): 제목")에서 종류의 이름을 읽습니다. 엔진 shared/diff-report.js 와 같은 규칙이에요.
 *
 * @param subject - 커밋 메시지의 첫 줄.
 * @returns 종류의 이름. 목록에 없는 type 이면 「type 없음」.
 */
export function typeLabelOfSubject(subject: string): string {
  const type: string | undefined = /^([a-z]+)(?:\([^)]*\))?!?:/.exec(subject)?.[1];
  return COMMIT_TYPES.find(([name]: readonly [string, string]): boolean => name === type)?.[1] ?? NO_COMMIT_TYPE;
}

/**
 * 커밋 본문의 "할 일: 2/3" 줄을 읽습니다.
 *
 * @param message - 커밋 메시지 전체.
 * @returns "2/3". 줄이 없으면 null.
 */
export function taskOfCommit(message: string): string | null {
  const match: RegExpExecArray | null = TASK_LINE.exec(bodyOfCommitMessage(message));
  return match === null ? null : `${match[1]}/${match[2]}`;
}

/**
 * 커밋 페이지에 글로 보여 줄 본문을 돌려줍니다. 머리에 이미 보인 「할 일: n/m」 줄(taskOfCommit 이 읽은 그 줄)만 빼요.
 *
 * @param message - 커밋 메시지 전체.
 * @returns 본문. 없으면 빈 글.
 */
export function bodyTextOfCommit(message: string): string {
  return bodyOfCommitMessage(message).replace(TASK_LINE, "").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * 주소의 sha 로 커밋을 찾습니다. 화면과 일꾼 보고에 보이는 짧은 sha(7자 이상)와 대문자도 받아요.
 *
 * @param commits - 이슈의 커밋.
 * @param sha - 주소에 적힌 sha.
 * @returns 찾은 커밋. 없으면 undefined.
 */
export function findCommit(commits: readonly Commit[], sha: string): Commit | undefined {
  const wanted: string = sha.toLowerCase();
  return wanted.length < 7 ? undefined : commits.find((commit: Commit): boolean => commit.sha.startsWith(wanted));
}

/**
 * 커밋을 종류별로 묶습니다. 묶음은 엔진이 정한 종류 순서, 묶음 안은 커밋한 순서예요.
 *
 * @param commits - 브랜치의 커밋. 오래된 것부터.
 * @returns 커밋이 있는 묶음만.
 */
export function groupCommits(commits: readonly Commit[]): CommitGroup[] {
  const entries: CommitEntry[] = commits.map((commit: Commit, index: number): CommitEntry => ({ commit: commit, order: index + 1 }));
  const labels: string[] = [...COMMIT_TYPES.map(([, label]: readonly [string, string]): string => label), NO_COMMIT_TYPE];
  return labels
    .map((label: string): CommitGroup => ({
      label: label,
      entries: entries.filter((entry: CommitEntry): boolean => typeLabelOfSubject(subjectOfCommit(entry.commit)) === label),
    }))
    .filter((group: CommitGroup): boolean => group.entries.length > 0);
}

/**
 * 코드 변경이 기준(COMMIT_MAX_LINES)을 넘는지 돌려줍니다. 문서(.md, .txt)는 세지 않아요.
 * 엔진은 이름 바꾼 파일을 지움 + 더함으로 세지만(--no-renames) GitHub 은 바뀐 줄만 알려 줘서,
 * 파일을 옮긴 커밋은 일꾼 보고보다 작게 나올 수 있어요. 옮기기 전 줄 수는 이 응답으로 알 수 없어요.
 */
export function isBigCommit(files: readonly CommitFile[]): boolean {
  const codeLines: number = files
    .filter((file: CommitFile): boolean => !DOC.test(file.filename))
    .reduce((total: number, file: CommitFile): number => total + file.additions + file.deletions, 0);
  return codeLines > COMMIT_MAX_LINES;
}

/** patch 가 없는 까닭이 「바뀐 줄이 없어서」인지 돌려줍니다. 내용이 그대로인 이름 바꿈, 빈 새 파일이 그래요. */
export function hasNoChangedLines(file: CommitFile): boolean {
  return file.patch === undefined && file.additions + file.deletions === 0;
}

/** 커밋한 순서로 앞뒤 커밋을 돌려줍니다. 없으면 undefined. */
export function neighborsOfCommit(commits: readonly Commit[], sha: string): { previous?: Commit; next?: Commit } {
  const index: number = commits.findIndex((commit: Commit): boolean => commit.sha === sha);
  return index === -1 ? {} : { previous: commits[index - 1], next: commits[index + 1] };
}

/** 파일들의 더한 줄 수나 뺀 줄 수를 모두 더합니다. */
export function sumOfLines(files: readonly CommitFile[], key: "additions" | "deletions"): number {
  return files.reduce((total: number, file: CommitFile): number => total + file[key], 0);
}
