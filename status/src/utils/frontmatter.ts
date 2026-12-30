interface MarkdownParts {
  properties: [string, string][];
  body: string;
}

// 글 맨 앞의 --- 와 --- 사이
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
// 예: name: claude-issue
const PROPERTY_LINE = /^([A-Za-z0-9_-]+):\s*(.*)$/;
// 예: description: >-
const BLOCK_MARK = /^[>|][-+]?$/;

export function splitFrontmatter(text: string): MarkdownParts {
  const match = FRONTMATTER.exec(text);
  if (match === null) {
    return { properties: [], body: text };
  }
  const properties: [string, string][] = [];
  for (const line of match[1].split(/\r?\n/)) {
    const pair = PROPERTY_LINE.exec(line);
    if (pair !== null) {
      properties.push([pair[1], readPropertyValue(pair[2])]);
      continue;
    }
    const lastProperty = properties.at(-1);
    if (lastProperty !== undefined && line.trim() !== "") {
      const nextText = line.trim().replace(/^-\s+/, "");
      lastProperty[1] = `${lastProperty[1]} ${nextText}`.trim();
    }
  }
  return { properties, body: text.slice(match[0].length) };
}

function readPropertyValue(raw: string): string {
  const value = raw.trim();
  if (BLOCK_MARK.test(value)) {
    return "";
  }
  // 예: "커밋 규칙" -> 커밋 규칙
  return value.replace(/^["']|["']$/g, "");
}
