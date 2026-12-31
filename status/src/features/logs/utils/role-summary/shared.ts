// ponytail: 엔진이 찍는 문구를 찾으므로 엔진의 문구가 바뀌면 요약에서 조용히 빠진다
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";

export interface RoleSummary {
  facts: LogFact[];
  handoff: string;
}

// 예: 「VERDICT: PASSED」
export const VERDICT_PATTERN: RegExp = /^VERDICT:\s*(\S+)/;
// 예: 「REASON: 완료 기준 3개가 모두 통과했어요.」
export const REASON_PATTERN: RegExp = /^REASON:\s*(.+)$/;

// 예: 「커밋을 올렸어요: feat: getItemCount 추가」
const PUSHED_COMMIT_PATTERN: RegExp = /^커밋을 올렸어요: (.+)$/;
// 예: 「→ Bash  git add src && git commit -q -m "feat: getItemCount 추가"」
const CLAUDE_COMMIT_PATTERN: RegExp = /^→ Bash .*git commit .*-m "([^"]+)/;

export function findLastMatch(lines: readonly string[], pattern: RegExp): RegExpExecArray | null {
  const lastLine: string | undefined = lines.findLast((line: string): boolean => pattern.test(line));
  return lastLine === undefined ? null : pattern.exec(lastLine);
}

export function findLastValue(lines: readonly string[], pattern: RegExp): string | null {
  const match: RegExpExecArray | null = findLastMatch(lines, pattern);
  return match === null ? null : match[1];
}

export function readValues(lines: readonly string[], pattern: RegExp): string[] {
  const values: string[] = [];
  for (const line of lines) {
    const match: RegExpExecArray | null = pattern.exec(line);
    if (match !== null) {
      values.push(match[1]);
    }
  }
  return values;
}

export function getLastLine(lines: readonly string[]): string {
  const lastLine: string = lines.findLast((line: string): boolean => line.trim() !== "") ?? "";
  return lastLine.trim();
}

export function readCommitTitles(lines: readonly string[]): string[] {
  // ponytail: 실패한 git commit 도 세어서 커밋 수가 실제보다 많을 수 있다
  const claudeTitles: string[] = readValues(lines, CLAUDE_COMMIT_PATTERN);
  const pushedTitles: string[] = readValues(lines, PUSHED_COMMIT_PATTERN);
  return claudeTitles.length > pushedTitles.length ? claudeTitles : pushedTitles;
}

export function makeCommitFact(titles: readonly string[]): LogFact {
  if (titles.length === 0) {
    return { label: "커밋", value: "없음", tone: StatusTone.IDLE };
  }
  const lastTitle: string = titles[titles.length - 1];
  return { label: "커밋", value: `${titles.length}개 · ${lastTitle}`, tone: StatusTone.OK };
}

export function makeToolErrorFact(lines: readonly string[]): LogFact {
  const count: number = lines.filter((line: string): boolean => line.startsWith("⚠ 도구 오류")).length;
  return {
    label: "도구 오류",
    value: `${count}번`,
    tone: count === 0 ? StatusTone.OK : StatusTone.WAITING,
  };
}
