// 예: "## 완료 기준"
const HEADING_LINE: RegExp = /^\s*#{1,6}\s/;
const HEADING_MARK: RegExp = /^\s*#{1,6}\s*/;
// 엔진(dispatch/conversation.py)이 받아 주는 모양과 같아야 한다. 예: "완료 기준", "완료기준"
const CHECKLIST_TITLE: RegExp = /^완료\s*기준$/;
const TASKS_TITLE: RegExp = /^할 일$/;
// 예: "- 첫째", "-첫째", "- [ ] 첫째", "* [x] 첫째" 에서 "첫째". "---" 와 "**굵게**" 는 항목이 아니다
const CHECKLIST_ITEM: RegExp = /^\s*(?!--|\*\*)[-*]\s*(?:\[.\])?\s*(.*)$/;
// 예: "1. 모델 고치기" 에서 "모델 고치기"
const NUMBERED_ITEM: RegExp = /^\s*\d+\.\s+(.+)$/;
// 예: "할 일: 2/3". 엔진 shared/diff-report.ts 가 읽는 줄과 모양이 같아야 한다
export const TASK_LINE: RegExp = /^할 일: *(\d+)\/(\d+) *$/m;

export function readChecklist(body: string): string[] {
  return readItems(getSectionLines(body, CHECKLIST_TITLE), CHECKLIST_ITEM);
}

export function readPlanTasks(planBody: string): string[] {
  return readItems(getSectionLines(planBody, TASKS_TITLE), NUMBERED_ITEM);
}

// GitHub 화면에서 쓴 글은 줄이 \r\n 으로 끝난다
const LINE_END: RegExp = /\r?\n/;

function getSectionLines(text: string, titlePattern: RegExp): string[] {
  const lines: string[] = [];
  let isInSection: boolean = false;
  for (const line of text.split(LINE_END)) {
    if (HEADING_LINE.test(line)) {
      isInSection = titlePattern.test(line.replace(HEADING_MARK, "").trim());
    } else if (isInSection) {
      lines.push(line);
    }
  }
  return lines;
}

function readItems(lines: readonly string[], itemPattern: RegExp): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const match: RegExpExecArray | null = itemPattern.exec(line);
    if (match !== null) {
      items.push(match[1].trim());
    }
  }
  return items.filter((item: string): boolean => item !== "");
}

export function getCommitBody(message: string): string {
  return message.split("\n").slice(1).join("\n");
}

export function readTaskNumber(message: string): number {
  const match: RegExpExecArray | null = TASK_LINE.exec(getCommitBody(message));
  return match === null ? 0 : Number(match[1]);
}
