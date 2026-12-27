// 엔진은 값을 적힌 글 그대로 읽으므로(yaml.BaseLoader) on, true 도 글자로 둔다
const SETTING_LINE = /^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/;
const BLOCK_MARK = /^([|>])([-+0-9]*)[ \t]*(#.*)?$/;
const INDENTED_LINE = /^[ \t]+\S/;

interface FileItem {
  readonly name: string;
  readonly value: string;
  readonly lines: readonly string[];
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}

function getBlockLines(linesAfterMark: readonly string[]): readonly string[] {
  const nextItemIndex = linesAfterMark.findIndex((line) => !INDENTED_LINE.test(line) && !isBlank(line));
  const lines = nextItemIndex === -1 ? linesAfterMark : linesAfterMark.slice(0, nextItemIndex);
  const lastIndentedIndex = lines.findLastIndex((line) => INDENTED_LINE.test(line));
  return lines.slice(0, lastIndentedIndex + 1);
}

function readBlockValue(blockMark: RegExpExecArray, blockLines: readonly string[]): string {
  if (blockLines.length === 0) {
    return "";
  }
  const filledLines = blockLines.filter((line) => !isBlank(line));
  const indent = Math.min(...filledLines.map((line) => line.length - line.trimStart().length));
  const lines = blockLines.map((line) => line.slice(indent));
  const joined = lines.join(blockMark[1] === "|" ? "\n" : " ");
  return blockMark[2].includes("-") ? joined : `${joined}\n`;
}

function readValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("\"")) {
    try {
      return JSON.parse(trimmed.slice(0, trimmed.lastIndexOf("\"") + 1));
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'")) {
    return trimmed.slice(1, trimmed.lastIndexOf("'")).replaceAll("''", "'");
  }
  return trimmed.replace(/\s+#.*$/, "");
}

function readFirstItem(lines: readonly string[]): FileItem {
  const setting = SETTING_LINE.exec(lines[0]);
  if (setting === null) {
    return { name: "", value: "", lines: [lines[0]] };
  }
  const [, name, rawValue] = setting;
  const blockMark = BLOCK_MARK.exec(rawValue.trim());
  if (blockMark === null) {
    return { name: name, value: readValue(rawValue), lines: [lines[0]] };
  }
  const blockLines = getBlockLines(lines.slice(1));
  return { name: name, value: readBlockValue(blockMark, blockLines), lines: [lines[0], ...blockLines] };
}

function splitItems(text: string): FileItem[] {
  const items: FileItem[] = [];
  let linesLeft: readonly string[] = text.split("\n");
  while (linesLeft.length > 0) {
    const item = readFirstItem(linesLeft);
    items.push(item);
    linesLeft = linesLeft.slice(item.lines.length);
  }
  return items;
}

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

export function writeSettings(text: string, changes: Readonly<Record<string, string>>): string {
  const newValues = new Map(Object.entries(changes));
  const writtenNames = new Set<string>();
  const lines: string[] = [];
  for (const item of splitItems(text)) {
    const value = newValues.get(item.name);
    if (value === undefined) {
      lines.push(...item.lines);
      continue;
    }
    // 같은 이름이 또 있으면 엔진은 마지막 줄을 쓰므로 한 줄만 남긴다
    if (!writtenNames.has(item.name)) {
      lines.push(...makeSettingLines(item.name, value));
      writtenNames.add(item.name);
    }
  }
  while (lines.at(-1) === "") {
    lines.pop();
  }
  for (const [name, value] of newValues) {
    if (!writtenNames.has(name)) {
      lines.push(...makeSettingLines(name, value));
    }
  }
  return `${lines.join("\n")}\n`;
}
