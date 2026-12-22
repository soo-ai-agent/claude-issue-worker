function sectionLines(text: string, title: string): string[] {
  const lines: string[] = [];
  let inSection: boolean = false;
  for (const line of text.split("\n")) {
    if (/^\s*#{1,6}\s/.test(line)) {
      inSection = line.replace(/^\s*#{1,6}\s*/, "").trim() === title;
      continue;
    }
    if (inSection) {
      lines.push(line);
    }
  }
  return lines;
}

function capturedItems(lines: readonly string[], pattern: RegExp): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const match: RegExpExecArray | null = pattern.exec(line);
    // 엔진의 질문 코멘트처럼 "- [ ] " 만 있는 빈 항목은 뺀다
    if (match !== null && match[1].trim() !== "") {
      items.push(match[1].trim());
    }
  }
  return items;
}

/**
 * 이슈 본문의 "완료 기준" 절에서 항목을 꺼냅니다.
 *
 * @param body - 이슈 본문.
 * @returns 완료 기준 항목의 글.
 */
export function doneChecklist(body: string): string[] {
  return capturedItems(sectionLines(body, "완료 기준"), /^\s*[-*]\s+(?:\[.\])?\s*(.*)$/);
}

/**
 * 계획 코멘트의 "할 일" 절에서 번호 목록을 꺼냅니다.
 *
 * @param planBody - 계획 코멘트 본문.
 * @returns 할 일의 글. 첫 항목이 1번입니다.
 */
export function tasksOfPlan(planBody: string): string[] {
  return capturedItems(sectionLines(planBody, "할 일"), /^\s*\d+\.\s+(.+)$/);
}

// 커밋 본문의 "할 일: 2/3" 줄. 읽는 곳과 본문에서 지우는 곳이 이 식 하나를 함께 써요.
// 출처: 엔진 shared/diff-report.js 의 /^할 일: *(\d+\/\d+) *$/m (같은 줄만 받아요)
export const TASK_LINE: RegExp = /^할 일: *(\d+)\/(\d+) *$/m;

/** 커밋 메시지에서 제목(첫 줄)을 뺀 본문을 돌려줍니다. 엔진도 「할 일」 줄을 본문에서만 찾아요. */
export function bodyOfCommitMessage(message: string): string {
  return message.split("\n").slice(1).join("\n");
}

/**
 * 커밋 본문의 "할 일: 2/3" 줄에서 몇 번째 할 일인지 읽습니다.
 *
 * @param message - 커밋 메시지 전체.
 * @returns 할 일 번호. 줄이 없으면 0.
 */
export function taskNumberOfCommit(message: string): number {
  const match: RegExpExecArray | null = TASK_LINE.exec(bodyOfCommitMessage(message));
  if (match === null) {
    return 0;
  }
  return Number(match[1]);
}
