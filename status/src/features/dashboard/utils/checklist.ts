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
  return capturedItems(sectionLines(body, "완료 기준"), /^\s*[-*]\s*(?:\[.\])?\s*(.+)$/);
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

/**
 * 커밋 본문의 "할 일: 2/3" 줄에서 몇 번째 할 일인지 읽습니다.
 *
 * @param message - 커밋 메시지 전체.
 * @returns 할 일 번호. 줄이 없으면 0.
 */
export function taskNumberOfCommit(message: string): number {
  const match: RegExpExecArray | null = /^할 일:\s*(\d+)\s*\/\s*\d+\s*$/m.exec(message);
  if (match === null) {
    return 0;
  }
  return Number(match[1]);
}

/**
 * 새 이슈의 본문을 착수가 읽는 형식으로 만듭니다.
 *
 * @param description - 설명.
 * @param checklistText - 완료 기준. 한 줄에 하나.
 * @returns "## 완료 기준" 절이 있는 본문. 완료 기준이 한 줄도 없으면 빈 문자열.
 */
export function issueBody(description: string, checklistText: string): string {
  const lines: string[] = checklistText.split("\n").map((line: string) => line.trim());
  const items: string[] = lines.filter((line: string) => line !== "");
  if (items.length === 0) {
    return "";
  }
  const list: string = items.map((item: string) => `- ${item}`).join("\n");
  return `${description.trim()}\n\n## 완료 기준\n\n${list}\n`;
}
