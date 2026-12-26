import type { LogEntry } from "@/features/workspace/utils/full-log";

// 터미널처럼 긴 결과는 앞 몇 줄만 보이고 나머지는 펼쳐 본다
const VISIBLE_LINES: number = 5;

/** ⎿ 아래에 그릴 줄 하나입니다. id 는 줄의 차례예요. diff 는 added, removed 이고 diff 가 아니면 null 이에요. */
export interface OutputLine {
  readonly id: number;
  readonly text: string;
  readonly diff: string | null;
}

/** ⎿ 아래에 그릴 줄들과, 접혀서 보이지 않는 줄 수입니다. */
export interface OutputView {
  readonly lines: readonly OutputLine[];
  readonly hiddenCount: number;
}

function diffKind(line: string): string | null {
  if (line.startsWith("+ ")) {
    return "added";
  }
  if (line.startsWith("- ")) {
    return "removed";
  }
  return null;
}

/** diff 를 접었을 때 한 줄. 예: "+3 −1줄 바꿈" */
function diffCount(lines: readonly string[]): string {
  const added: number = lines.filter((line: string): boolean => diffKind(line) === "added").length;
  const removed: number = lines.filter((line: string): boolean => diffKind(line) === "removed").length;
  return `+${added} −${removed}줄 바꿈`;
}

/**
 * ⎿ 아래 줄들을 고릅니다. diff 가 아니면 VISIBLE_LINES 줄 넘는 부분을 접어 둡니다.
 * isCompact 면 첫 줄만 보여요. diff 는 첫 줄 대신 바뀐 줄 수를 보여요(첫 줄이 지운 줄이면 헷갈려요).
 */
export function outputViewOf(entry: LogEntry, isCompact: boolean, isExpanded: boolean): OutputView {
  const all: string[] = entry.body.split("\n");
  const isCounted: boolean = isCompact && entry.isDiff && !isExpanded && all.length > 1;
  const lines: string[] = isCounted ? [diffCount(all)] : all;
  const visible: number = isCompact ? 1 : VISIBLE_LINES;
  const hiddenCount: number = (entry.isDiff && !isCompact) || isExpanded ? 0 : Math.max(0, all.length - visible);
  const shown: string[] = hiddenCount === 0 ? lines : lines.slice(0, visible);
  return {
    lines: shown.map((line: string, index: number): OutputLine => ({ id: index, text: line, diff: entry.isDiff && !isCounted ? diffKind(line) : null })),
    hiddenCount: hiddenCount,
  };
}

/** ⏺ 줄의 제목입니다. 접을 때 여러 줄 도구 입력(heredoc Bash)은 첫 줄만 보여요. */
export function entryTitleOf(title: string, isFirstLineOnly: boolean): string {
  return isFirstLineOnly && title.includes("\n") ? `${title.split("\n")[0]} …` : title;
}
