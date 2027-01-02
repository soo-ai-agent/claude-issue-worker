import { isMap, isScalar, parseDocument, type Document } from "yaml";

import { InputError } from "@/lib/api-error";

interface FileItem {
  name: string;
  value: string;
  start: number;
  valueEnd: number;
  end: number;
}

function readItems(text: string): FileItem[] {
  // 엔진(yaml.BaseLoader)처럼 on, 3 도 글자로 읽고 같은 이름이 두 번 있어도 받아들인다
  const { contents, errors }: Document.Parsed = parseDocument(text, { schema: "failsafe", uniqueKeys: false });
  if (errors.length > 0) {
    const line: number = errors[0].linePos?.[0].line ?? 1;
    throw new InputError(`설정 파일의 ${line}번째 줄을 읽지 못했어요. 파일에서 그 줄의 값을 큰따옴표로 감싸 주세요. 예: 이름: "값"`);
  }
  if (!isMap(contents)) {
    return [];
  }
  const items: FileItem[] = [];
  for (const { key, value } of contents.items) {
    if (isScalar(key) && isScalar(value)) {
      const [valueStart, valueEnd, itemEnd]: [number, number, number] = value.range;
      const isBlank: boolean = valueStart === valueEnd;
      items.push({
        name: String(key.value),
        value: String(value.value),
        start: key.range[0],
        valueEnd,
        // yaml 은 빈 값 다음 줄의 주석까지 그 항목으로 본다
        end: isBlank ? getLineEnd(text, valueEnd) : itemEnd,
      });
    }
  }
  return items;
}

export function parseSettings(text: string): Record<string, string> {
  const pairs: string[][] = readItems(text).map((item: FileItem): string[] => [item.name, item.value]);
  return Object.fromEntries(pairs);
}

export function writeSettings(text: string, changes: Record<string, string>): string {
  let newText: string = text;
  for (const [name, value] of Object.entries(changes)) {
    newText = writeSetting(newText, name, value);
  }
  return newText;
}

function writeSetting(text: string, name: string, value: string): string {
  const items: FileItem[] = readItems(text).filter((item: FileItem): boolean => item.name === name);
  const lastItem: FileItem | undefined = items.at(-1);
  if (lastItem === undefined) {
    return value === "" ? text : `${closeLastLine(text)}${name}: ${JSON.stringify(value)}\n`;
  }
  const before: string = text.slice(0, lastItem.start);
  // 같은 이름이 또 있으면 엔진은 마지막 줄을 쓰므로 한 줄만 남긴다
  if (value === "" || items.length > 1) {
    return writeSetting(before + text.slice(lastItem.end), name, value);
  }
  const gap: string = getGapAfterValue(text, lastItem.valueEnd);
  const after: string = text.slice(lastItem.valueEnd);
  return `${before}${name}: ${JSON.stringify(value)}${gap}${after}`;
}

function getLineEnd(text: string, from: number): number {
  const lineBreak: number = text.indexOf("\n", from);
  return lineBreak === -1 ? text.length : lineBreak + 1;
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
