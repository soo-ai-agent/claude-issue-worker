// ponytail: 엔진이 찍는 문구를 찾으므로 엔진의 문구가 바뀌면 요약에서 조용히 빠진다
export const CREATED_PULL_PATTERN: RegExp = /^PR #(\d+) 생성됨/;
export const PUSH_PATTERN: RegExp = /^To https?:\/\//;
export const VERDICT_PATTERN: RegExp = /^VERDICT:\s*(\S+)/;
export const PASS_COUNT_PATTERN: RegExp = /^ℹ pass (\d+)/;
export const TEST_EXIT_CODE_PATTERN: RegExp = /^테스트 명령 종료 코드: (\d+)/;
export const STARTED_ISSUE_PATTERN: RegExp = /^issue #(\d+):? 착수/;
export const CLOSED_TARGET_PATTERN: RegExp = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/;
const PUSHED_COMMIT_PATTERN: RegExp = /^커밋을 올렸어요: (.+)$/;
const CLAUDE_COMMIT_PATTERN: RegExp = /^→ Bash .*git commit .*-m "([^"]+)/;

export function hasLine(lines: readonly string[], pattern: RegExp): boolean {
  return lines.some((line: string): boolean => pattern.test(line));
}

export function countMatches(lines: readonly string[], pattern: RegExp): number {
  return lines.filter((line: string): boolean => pattern.test(line)).length;
}

export function findLastMatch(lines: readonly string[], pattern: RegExp): RegExpExecArray | null {
  const lastLine: string | null = lines.findLast((line: string): boolean => pattern.test(line)) ?? null;
  return lastLine === null ? null : pattern.exec(lastLine);
}

export function findLastValue(lines: readonly string[], pattern: RegExp): string | null {
  return findLastMatch(lines, pattern)?.[1] ?? null;
}

export function readValues(lines: readonly string[], pattern: RegExp): string[] {
  return lines.flatMap((line: string): string | [] => pattern.exec(line)?.[1] ?? []);
}

export function getLastLine(lines: readonly string[]): string {
  return lines.findLast((line: string): boolean => line.trim() !== "")?.trim() ?? "";
}

export function readCommitTitles(lines: readonly string[]): string[] {
  // ponytail: 실패한 git commit 도 세어서 커밋 수가 실제보다 많을 수 있다
  const claudeTitles: string[] = readValues(lines, CLAUDE_COMMIT_PATTERN);
  const pushedTitles: string[] = readValues(lines, PUSHED_COMMIT_PATTERN);
  return claudeTitles.length > pushedTitles.length ? claudeTitles : pushedTitles;
}

export function countFindings(lines: readonly string[]): number | null {
  const titleIndex: number = lines.findLastIndex((line: string): boolean => line.trim() === "## 지적");
  if (titleIndex === -1) {
    return null;
  }
  const afterTitle: string[] = lines.slice(titleIndex + 1).filter((line: string): boolean => line.trim() !== "");
  if (afterTitle[0]?.trim() === "없음") {
    return 0;
  }
  const nextTitleIndex: number = afterTitle.findIndex((line: string): boolean => line.startsWith("## "));
  const findingLines: string[] = nextTitleIndex === -1 ? afterTitle : afterTitle.slice(0, nextTitleIndex);
  return countMatches(findingLines, /^- /);
}
