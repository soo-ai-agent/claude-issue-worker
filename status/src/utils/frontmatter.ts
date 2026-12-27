interface MarkdownParts {
  // [이름, 값]의 목록
  properties: [string, string][];
  body: string;
}

// 글 맨 앞의 --- 와 --- 사이
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
// 예: name: claude-issue
const PROPERTY_LINE = /^([A-Za-z0-9_-]+):\s*(.*)$/;
// 값을 다음 줄부터 적는다는 표시. 예: description: >-
const BLOCK_MARK = /^[>|][-+]?$/;

// 마크다운 글을 맨 앞의 속성과 본문으로 가른다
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
    // 이름이 없는 줄은 바로 앞 속성의 값에 이어 붙인다. 목록이면 앞의 - 를 뗀다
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
  // 앞뒤 따옴표를 뗀다
  return value.replace(/^["']|["']$/g, "");
}
