// .github/claude.yml 을 읽고 고친다. 주석과 줄 순서를 지키려고 한 줄씩 직접 다룬다
// 엔진은 값을 적힌 글 그대로 읽으므로(yaml.BaseLoader) on, true 도 글자로 둔다

// 예: CLAUDE_MAX_ROUNDS: 3
const SETTING_LINE = /^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/;
// 값을 다음 줄부터 여러 줄로 적는다는 표시. 예: CLAUDE_TEST_COMMAND: |
const BLOCK_MARK = /^([|>])([-+0-9]*)[ \t]*(#.*)?$/;
const INDENTED_LINE = /^[ \t]+\S/;

// 설정 하나 또는 주석, 빈 줄 하나. 주석과 빈 줄은 name 이 비어 있다
interface FileItem {
  name: string;
  value: string;
  lines: string[];
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}

// 표시 바로 아래에 들여 쓴 줄들. 사이의 빈 줄은 넣고 끝의 빈 줄은 뺀다
function getBlockLines(linesAfterMark: string[]): string[] {
  let lineCount = 0;
  for (const [index, line] of linesAfterMark.entries()) {
    if (INDENTED_LINE.test(line)) {
      lineCount = index + 1;
    } else if (!isBlank(line)) {
      break;
    }
  }
  return linesAfterMark.slice(0, lineCount);
}

function readBlockValue(blockMark: RegExpExecArray, blockLines: string[]): string {
  if (blockLines.length === 0) {
    return "";
  }
  // 가장 적게 들여 쓴 줄만큼 모든 줄의 앞을 뗀다
  const filledLines = blockLines.filter((line) => !isBlank(line));
  const indents = filledLines.map((line) => line.length - line.trimStart().length);
  const indent = Math.min(...indents);
  const lines = blockLines.map((line) => line.slice(indent));
  // | 는 줄바꿈을 지키고 > 는 빈칸으로 잇는다. 뒤에 - 가 붙으면 끝의 줄바꿈을 뺀다
  const [, mark, options] = blockMark;
  const text = lines.join(mark === "|" ? "\n" : " ");
  return options.includes("-") ? text : `${text}\n`;
}

function readValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"')) {
    try {
      return JSON.parse(trimmed.slice(0, trimmed.lastIndexOf('"') + 1));
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'")) {
    return trimmed.slice(1, trimmed.lastIndexOf("'")).replaceAll("''", "'");
  }
  // 값 뒤의 주석을 뗀다. 예: 3 # 횟수
  return trimmed.replace(/\s+#.*$/, "");
}

function readFirstItem(lines: string[]): FileItem {
  const setting = SETTING_LINE.exec(lines[0]);
  if (setting === null) {
    return { name: "", value: "", lines: [lines[0]] };
  }
  const [, name, rawValue] = setting;
  const blockMark = BLOCK_MARK.exec(rawValue.trim());
  if (blockMark === null) {
    return { name, value: readValue(rawValue), lines: [lines[0]] };
  }
  const blockLines = getBlockLines(lines.slice(1));
  return { name, value: readBlockValue(blockMark, blockLines), lines: [lines[0], ...blockLines] };
}

function splitItems(text: string): FileItem[] {
  const items: FileItem[] = [];
  let linesLeft = text.split("\n");
  while (linesLeft.length > 0) {
    const item = readFirstItem(linesLeft);
    items.push(item);
    linesLeft = linesLeft.slice(item.lines.length);
  }
  return items;
}

// 값을 비우면 그 설정을 파일에서 뺀다
function makeSettingLines(name: string, value: string): string[] {
  return value === "" ? [] : [`${name}: ${JSON.stringify(value)}`];
}

export function parseSettings(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const item of splitItems(text)) {
    if (item.name !== "") {
      values[item.name] = item.value;
    }
  }
  return values;
}

export function writeSettings(text: string, changes: Record<string, string>): string {
  const newValues = new Map(Object.entries(changes));
  const writtenNames = new Set<string>();
  const lines: string[] = [];
  for (const item of splitItems(text)) {
    const value = newValues.get(item.name);
    if (value === undefined) {
      lines.push(...item.lines);
      continue;
    }
    // changes 에 있는 이름은 그 자리에서 새 값으로 바꾼다
    // 같은 이름이 또 있으면 엔진은 마지막 줄을 쓰므로 한 줄만 남긴다
    if (!writtenNames.has(item.name)) {
      lines.push(...makeSettingLines(item.name, value));
      writtenNames.add(item.name);
    }
  }
  while (lines.at(-1) === "") {
    lines.pop();
  }
  // 파일에 없던 이름은 끝에 붙인다
  for (const [name, value] of newValues) {
    if (!writtenNames.has(name)) {
      lines.push(...makeSettingLines(name, value));
    }
  }
  return `${lines.join("\n")}\n`;
}
