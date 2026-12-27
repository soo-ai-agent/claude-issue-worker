// 이슈 본문, 계획 코멘트, 커밋 메시지에서 완료 기준과 할 일을 읽는다

// 예: "## 완료 기준"
const HEADING_LINE = /^\s*#{1,6}\s/;
const HEADING_MARK = /^\s*#{1,6}\s*/;
// 예: "- 첫째", "- [ ] 첫째", "* [x] 첫째" 에서 "첫째"
const CHECKLIST_ITEM = /^\s*[-*]\s+(?:\[.\])?\s*(.*)$/;
// 예: "1. 모델 고치기" 에서 "모델 고치기"
const NUMBERED_ITEM = /^\s*\d+\.\s+(.+)$/;
// 예: "할 일: 2/3". 엔진 shared/diff-report.js 가 읽는 줄과 모양이 같아야 한다.
export const TASK_LINE = /^할 일: *(\d+)\/(\d+) *$/m;

export function readChecklist(body: string): string[] {
  return readItems(getSectionLines(body, "완료 기준"), CHECKLIST_ITEM);
}

export function readPlanTasks(planBody: string): string[] {
  return readItems(getSectionLines(planBody, "할 일"), NUMBERED_ITEM);
}

// title 이 제목인 절의 줄만 모은다. 다음 제목이 나오면 끝난다
function getSectionLines(text: string, title: string): string[] {
  const lines: string[] = [];
  let isInSection = false;
  for (const line of text.split("\n")) {
    if (HEADING_LINE.test(line)) {
      isInSection = line.replace(HEADING_MARK, "").trim() === title;
    } else if (isInSection) {
      lines.push(line);
    }
  }
  return lines;
}

function readItems(lines: string[], itemPattern: RegExp): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const item = itemPattern.exec(line)?.[1].trim();
    if (item !== undefined && item !== "") {
      items.push(item);
    }
  }
  return items;
}

// 첫 줄인 제목을 뺀 나머지
export function getCommitBody(message: string): string {
  return message.split("\n").slice(1).join("\n");
}

// 커밋이 몇 번 할 일인지. 적혀 있지 않으면 0
export function readTaskNumber(message: string): number {
  const match = TASK_LINE.exec(getCommitBody(message));
  return match === null ? 0 : Number(match[1]);
}
