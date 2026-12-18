// 작업 저장소의 .github/claude.yml 은 `이름: "값"` 줄로만 쓴다(엔진도 dict, list 값은 읽지 않는다).
// YAML 라이브러리 없이 이 모양만 읽고 쓰며, 주석과 줄 순서는 그대로 둔다.
const LINE_PATTERN: RegExp = /^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/;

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
  for (const line of text.split("\n")) {
    const match: RegExpExecArray | null = LINE_PATTERN.exec(line);
    if (match !== null) {
      values[match[1]] = valueOf(match[2]);
    }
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
  for (const line of text.split("\n")) {
    const match: RegExpExecArray | null = LINE_PATTERN.exec(line);
    if (match === null || !left.has(match[1])) {
      lines.push(line);
      continue;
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
