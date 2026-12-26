// 작업 저장소의 .github/claude.yml 은 `이름: "값"` 줄로 쓴다(엔진도 dict, list 값은 읽지 않는다).
// 사람이 쓴 `이름: |` 아래 들여 쓴 여러 줄(블록 값)도 한 항목으로 읽고 고친다.
// YAML 라이브러리 없이 이 모양만 읽고 쓰며, 주석과 줄 순서는 그대로 둔다.
// 엔진은 맨 값을 적힌 글 그대로 읽으므로(yaml.BaseLoader) 여기서도 on, true 를 글자로 둔다.
const LINE_PATTERN: RegExp = /^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/;
const BLOCK_PATTERN: RegExp = /^([|>])([-+0-9]*)[ \t]*(#.*)?$/;

// start 줄의 블록 값이 끝난 다음 줄 번호. 들여 쓴 줄과 그 사이 빈 줄까지가 블록이다
function blockEnd(lines: readonly string[], start: number): number {
  let end: number = start + 1;
  for (let index: number = start + 1; index < lines.length; index += 1) {
    if (/^[ \t]+\S/.test(lines[index])) {
      end = index + 1;
    } else if (lines[index].trim() !== "") {
      break;
    }
  }
  return end;
}

function blockValueOf(style: RegExpExecArray, body: readonly string[]): string {
  if (body.every((line: string) => line.trim() === "")) {
    return "";
  }
  const indent: number = Math.min(...body.filter((line: string) => line.trim() !== "")
    .map((line: string) => line.length - line.trimStart().length));
  const lines: string[] = body.map((line: string) => line.slice(indent));
  const joined: string = style[1] === "|" ? lines.join("\n") : lines.join(" ");
  return style[2].includes("-") ? joined : `${joined}\n`;
}

function valueOf(raw: string): string {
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

/**
 * 설정 파일에서 이름과 값을 읽습니다. 주석으로 꺼 둔 줄은 읽지 않습니다.
 *
 * @param text - 설정 파일의 글.
 * @returns 이름마다 값.
 */
export function parseSettings(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  const lines: string[] = text.split("\n");
  for (let index: number = 0; index < lines.length; index += 1) {
    const match: RegExpExecArray | null = LINE_PATTERN.exec(lines[index]);
    if (match === null) {
      continue;
    }
    const style: RegExpExecArray | null = BLOCK_PATTERN.exec(match[2].trim());
    if (style === null) {
      values[match[1]] = valueOf(match[2]);
      continue;
    }
    const end: number = blockEnd(lines, index);
    values[match[1]] = blockValueOf(style, lines.slice(index + 1, end));
    index = end - 1;
  }
  return values;
}

/**
 * 설정 파일의 값을 바꿉니다. 있는 줄은 그 자리에서 고치고, 없는 이름은 끝에 붙이고, 빈 값은 줄을 지웁니다.
 *
 * @param text - 지금 설정 파일의 글.
 * @param changes - 바꿀 이름과 값. 빈 문자열은 지우기입니다.
 * @returns 바뀐 설정 파일의 글.
 */
export function writeSettings(text: string, changes: Readonly<Record<string, string>>): string {
  const left: Map<string, string> = new Map(Object.entries(changes));
  const lines: string[] = [];
  const oldLines: string[] = text.split("\n");
  for (let index: number = 0; index < oldLines.length; index += 1) {
    const line: string = oldLines[index];
    const match: RegExpExecArray | null = LINE_PATTERN.exec(line);
    if (match === null || !left.has(match[1])) {
      lines.push(line);
      continue;
    }
    if (BLOCK_PATTERN.test(match[2].trim())) {
      index = blockEnd(oldLines, index) - 1;
    }
    const value: string = left.get(match[1]) ?? "";
    left.delete(match[1]);
    if (value !== "") {
      lines.push(`${match[1]}: ${JSON.stringify(value)}`);
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  for (const [name, value] of left) {
    if (value !== "") {
      lines.push(`${name}: ${JSON.stringify(value)}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
