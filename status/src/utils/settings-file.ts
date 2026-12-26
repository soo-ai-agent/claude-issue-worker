// 엔진은 값을 적힌 글 그대로 읽으므로(yaml.BaseLoader) on, true 도 글자로 둔다
const SETTING_LINE: RegExp = /^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/;
const BLOCK_MARK: RegExp = /^([|>])([-+0-9]*)[ \t]*(#.*)?$/;
const INDENTED_LINE: RegExp = /^[ \t]+\S/;

interface FileItem {
  readonly name: string;
  readonly value: string;
  readonly lines: readonly string[];
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}

function getBlockLines(linesAfterMark: readonly string[]): readonly string[] {
  const nextItemIndex: number = linesAfterMark.findIndex((line: string): boolean => !INDENTED_LINE.test(line) && !isBlank(line));
  const lines: readonly string[] = nextItemIndex === -1 ? linesAfterMark : linesAfterMark.slice(0, nextItemIndex);
  const lastIndentedIndex: number = lines.findLastIndex((line: string): boolean => INDENTED_LINE.test(line));
  return lines.slice(0, lastIndentedIndex + 1);
}

function readBlockValue(blockMark: RegExpExecArray, blockLines: readonly string[]): string {
  if (blockLines.length === 0) {
    return "";
  }
  const filledLines: string[] = blockLines.filter((line: string): boolean => !isBlank(line));
  const indent: number = Math.min(...filledLines.map((line: string): number => line.length - line.trimStart().length));
  const lines: string[] = blockLines.map((line: string): string => line.slice(indent));
  const joined: string = lines.join(blockMark[1] === "|" ? "\n" : " ");
  return blockMark[2].includes("-") ? joined : `${joined}\n`;
}

function readValue(raw: string): string {
  const trimmed: string = raw.trim();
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
  const setting: RegExpExecArray | null = SETTING_LINE.exec(lines[0]);
  if (setting === null) {
    return { name: "", value: "", lines: [lines[0]] };
  }
  const [, name, rawValue]: string[] = setting;
  const blockMark: RegExpExecArray | null = BLOCK_MARK.exec(rawValue.trim());
  if (blockMark === null) {
    return { name: name, value: readValue(rawValue), lines: [lines[0]] };
  }
  const blockLines: readonly string[] = getBlockLines(lines.slice(1));
  return { name: name, value: readBlockValue(blockMark, blockLines), lines: [lines[0], ...blockLines] };
}

function splitItems(text: string): FileItem[] {
  const items: FileItem[] = [];
  let linesLeft: readonly string[] = text.split("\n");
  while (linesLeft.length > 0) {
    const item: FileItem = readFirstItem(linesLeft);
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
  const newValues: Map<string, string> = new Map(Object.entries(changes));
  const writtenNames: Set<string> = new Set();
  const lines: string[] = [];
  for (const item of splitItems(text)) {
    const value: string | undefined = newValues.get(item.name);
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
