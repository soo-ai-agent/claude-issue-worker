export interface MarkdownParts {
  properties: [string, string][];
  body: string;
}

interface PropertyLines {
  name: string;
  firstLine: string;
  nextLines: string[];
}

// 글 맨 앞의 --- 와 --- 사이. 예: "---\nname: claude-issue\n---\n본문", 빈 것은 "---\n---\n본문"
export const FRONTMATTER: RegExp = /^---\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/;
// 예: name: claude-issue
const PROPERTY_LINE: RegExp = /^([A-Za-z0-9_-]+):\s*(.*)$/;
// 예: description: >-
const BLOCK_MARK: RegExp = /^[>|][-+]?$/;

export function splitFrontmatter(text: string): MarkdownParts {
  const match: RegExpExecArray | null = FRONTMATTER.exec(text);
  if (match === null) {
    return { properties: [], body: text };
  }
  const found: PropertyLines[] = [];
  for (const line of (match[1] ?? "").split(/\r?\n/)) {
    const pair: RegExpExecArray | null = PROPERTY_LINE.exec(line);
    if (pair !== null) {
      found.push({ name: pair[1], firstLine: pair[2].trim(), nextLines: [] });
    } else if (line.trim() !== "" && !line.startsWith("#")) {
      found.at(-1)?.nextLines.push(line.trim().replace(/^-\s+/, ""));
    }
  }
  return {
    properties: found.map((property: PropertyLines): [string, string] => [property.name, readPropertyValue(property)]),
    body: text.slice(match[0].length),
  };
}

function readPropertyValue({ firstLine, nextLines }: PropertyLines): string {
  // 다음 줄부터 적은 글과 목록에서는 따옴표도 글의 일부다
  if (firstLine === "" || BLOCK_MARK.test(firstLine)) {
    return nextLines.join(" ");
  }
  const value: string = [firstLine, ...nextLines].join(" ");
  // 예: "커밋 규칙" -> 커밋 규칙
  return value.replace(/^(["'])(.*)\1$/, "$2");
}
