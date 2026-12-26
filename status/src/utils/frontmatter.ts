export interface MarkdownParts {
  readonly properties: readonly (readonly [string, string])[];
  readonly body: string;
}

const FRONTMATTER: RegExp = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const PROPERTY_LINE: RegExp = /^([A-Za-z0-9_-]+):\s*(.*)$/;
const BLOCK_MARK: RegExp = /^[>|][-+]?$/;

function readPropertyValue(raw: string): string {
  const trimmed: string = raw.trim();
  if (BLOCK_MARK.test(trimmed)) {
    return "";
  }
  return trimmed.replace(/^["']|["']$/g, "");
}

export function splitFrontmatter(text: string): MarkdownParts {
  const match: RegExpExecArray | null = FRONTMATTER.exec(text);
  if (match === null) {
    return { properties: [], body: text };
  }
  const properties: [string, string][] = [];
  for (const line of match[1].split(/\r?\n/)) {
    const pair: RegExpExecArray | null = PROPERTY_LINE.exec(line);
    if (pair !== null) {
      properties.push([pair[1], readPropertyValue(pair[2])]);
    } else if (properties.length > 0 && line.trim() !== "") {
      const last: [string, string] = properties[properties.length - 1];
      last[1] = `${last[1]} ${line.trim().replace(/^-\s+/, "")}`.trim();
    }
  }
  return { properties: properties, body: text.slice(match[0].length) };
}
