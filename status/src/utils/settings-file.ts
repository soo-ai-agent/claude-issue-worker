import { isMap, isScalar, parseDocument } from "yaml";

interface FileItem {
  name: string;
  value: string;
  start: number;
  valueEnd: number;
  end: number;
}

function readItems(text: string): FileItem[] {
  // 엔진(yaml.BaseLoader)처럼 on, 3 도 글자로 읽고 같은 이름이 두 번 있어도 받아들인다
  const { contents } = parseDocument(text, { schema: "failsafe", uniqueKeys: false });
  if (!isMap(contents)) {
    return [];
  }
  const items: FileItem[] = [];
  for (const { key, value } of contents.items) {
    if (isScalar(key) && isScalar(value)) {
      const [, valueEnd, end] = value.range;
      items.push({
        name: String(key.value),
        value: String(value.value),
        start: key.range[0],
        valueEnd,
        end,
      });
    }
  }
  return items;
}

export function parseSettings(text: string): Record<string, string> {
  const pairs = readItems(text).map((item) => [item.name, item.value]);
  return Object.fromEntries(pairs);
}

export function writeSettings(text: string, changes: Record<string, string>): string {
  let newText = text;
  for (const [name, value] of Object.entries(changes)) {
    newText = writeSetting(newText, name, value);
  }
  return newText;
}

function writeSetting(text: string, name: string, value: string): string {
  const items = readItems(text).filter((item) => item.name === name);
  const lastItem = items.at(-1);
  if (lastItem === undefined) {
    return value === "" ? text : `${closeLastLine(text)}${name}: ${JSON.stringify(value)}\n`;
  }
  const before = text.slice(0, lastItem.start);
  // 같은 이름이 또 있으면 엔진은 마지막 줄을 쓰므로 한 줄만 남긴다
  if (value === "" || items.length > 1) {
    return writeSetting(before + text.slice(lastItem.end), name, value);
  }
  const gap = getGapAfterValue(text, lastItem.valueEnd);
  const after = text.slice(lastItem.valueEnd);
  return `${before}${name}: ${JSON.stringify(value)}${gap}${after}`;
}

function closeLastLine(text: string): string {
  return text === "" || text.endsWith("\n") ? text : `${text}\n`;
}

function getGapAfterValue(text: string, valueEnd: number): string {
  // | 로 적은 값은 끝의 줄바꿈까지 값이다
  if (text[valueEnd - 1] === "\n") {
    return "\n";
  }
  // 빈 값은 주석에 붙어 끝난다. 예: CLAUDE_MODEL: # 아직 없음
  return text[valueEnd] === "#" ? " " : "";
}
