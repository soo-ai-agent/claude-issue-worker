/** 마크다운 파일 맨 앞의 머리말(--- 사이 key: value)과 본문입니다. */
export interface MarkdownParts {
  readonly properties: readonly (readonly [string, string])[];
  readonly body: string;
}

/**
 * 마크다운 파일에서 머리말을 떼어 냅니다. 머리말이 없으면 properties 가 비어 있습니다.
 * 한 줄 key: value 만 읽고, 여러 줄 값은 이어 붙입니다.
 */
export function splitFrontmatter(text: string): MarkdownParts {
  const match: RegExpMatchArray | null = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (match === null) {
    return { properties: [], body: text };
  }
  const properties: [string, string][] = [];
  for (const line of match[1].split(/\r?\n/)) {
    const pair: RegExpMatchArray | null = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (pair !== null) {
      // > 나 | 는 다음 줄부터 값이 이어진다는 YAML 표시라 값에서 뺀다
      const value: string = /^[>|][-+]?$/.test(pair[2].trim()) ? "" : pair[2].trim().replace(/^["']|["']$/g, "");
      properties.push([pair[1], value]);
    } else if (properties.length > 0 && line.trim() !== "") {
      const last: [string, string] = properties[properties.length - 1];
      last[1] = `${last[1]} ${line.trim().replace(/^-\s+/, "")}`.trim();
    }
  }
  return { properties: properties, body: text.slice(match[0].length) };
}
