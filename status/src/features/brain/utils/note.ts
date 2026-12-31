import type { BrainNote } from "@/features/brain/types/brain-note";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import type { PropertyValue } from "@/features/brain/types/property-value";
import { isBinaryPath } from "@/lib/github/contents";
import { FRONTMATTER } from "@/utils/frontmatter";

type Properties = Record<string, PropertyValue>;

export const MARKDOWN_EXTENSION: RegExp = /\.md$/i;

export function parseNote(file: { path: string; text: string }): BrainNote {
  const { properties, body } = splitProperties(file.text);
  return {
    path: file.path,
    name: getNoteName(file.path),
    folder: getTopFolder(file.path),
    properties,
    linkedNames: readLinkedNames(body),
    wordCount: body.split(/\s+/).filter((word: string): boolean => word !== "").length,
  };
}

export function getNoteName(path: string): string {
  const fileName: string = path.slice(path.lastIndexOf("/") + 1);
  return fileName.replace(MARKDOWN_EXTENSION, "");
}

function getTopFolder(path: string): string {
  const names: string[] = path.split("/");
  return names.length > 2 ? names[1] : "";
}

function splitProperties(text: string): { properties: Properties; body: string } {
  const match: RegExpMatchArray | null = text.match(FRONTMATTER);
  if (match === null) {
    return { properties: {}, body: text };
  }
  return { properties: readProperties(match[1] ?? ""), body: text.slice(match[0].length) };
}

// 예: "repo: storefront-web"
const PROPERTY: RegExp = /^([^\s:#][^:]*):\s*(.*)$/;
// 예: "  - hub"
const LIST_ITEM: RegExp = /^\s*-\s+(.*)$/;

// ponytail: Obsidian 속성 창이 쓰는 모양만 읽으므로 여러 줄 글이나 겹친 YAML 은 읽지 못한다
function readProperties(text: string): Properties {
  const properties: Properties = {};
  let openList: string[] | undefined;
  for (const line of text.split(/\r?\n/)) {
    const item: RegExpMatchArray | null = line.match(LIST_ITEM);
    if (item !== null && openList !== undefined) {
      openList.push(removeQuotes(item[1]));
      continue;
    }
    const property: RegExpMatchArray | null = line.match(PROPERTY);
    if (property === null) {
      continue;
    }
    const name: string = property[1].trim();
    const value: string = property[2].trim();
    if (value === "") {
      openList = [];
      properties[name] = openList;
    } else {
      openList = undefined;
      properties[name] = readPropertyValue(value);
    }
  }
  return properties;
}

function readPropertyValue(value: string): PropertyValue {
  if (value.startsWith("[") && value.endsWith("]")) {
    const items: string[] = value.slice(1, -1).split(",").map(removeQuotes);
    return items.filter((item: string): boolean => item !== "");
  }
  return removeQuotes(value);
}

function removeQuotes(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2");
}

// ``` 로 감싼 여러 줄 코드와 ` 로 감싼 한 줄 코드
const CODE_BLOCK: RegExp = /```[\s\S]*?(```|$)/g;
const INLINE_CODE: RegExp = /`[^`\n]*`/g;

function readLinkedNames(body: string): string[] {
  const bodyWithoutCode: string = body.replace(CODE_BLOCK, "").replace(INLINE_CODE, "");
  const names: Set<string> = new Set<string>();
  for (const part of splitWikilinks(bodyWithoutCode)) {
    if (part.kind === LinkPartKind.LINK) {
      names.add(part.target);
    }
  }
  return [...names];
}

type LinkPart = { kind: LinkPartKind.TEXT; text: string } | { kind: LinkPartKind.LINK; target: string; label: string };

// 예: [[주문]], [[주문#흐름]], [[주문|주문 흐름]]
const WIKILINK: RegExp = /!?\[\[([^[\]\n]+?)\]\]/g;

export function splitWikilinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let textStart: number = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const { target, label } = parseWikilink(match[1]);
    if (target === "" || isAttachment(target)) {
      continue;
    }
    if (match.index > textStart) {
      parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart, match.index) });
    }
    parts.push({ kind: LinkPartKind.LINK, target, label });
    textStart = match.index + match[0].length;
  }
  if (textStart < text.length) {
    parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart) });
  }
  return parts;
}

// SVG 는 글로 열 수 있어 isBinaryPath 가 고르지 않는다
function isAttachment(target: string): boolean {
  return isBinaryPath(target) || target.toLowerCase().endsWith(".svg");
}

function parseWikilink(inner: string): { target: string; label: string } {
  const [linkText, ...labelParts] = inner.split("|");
  // 마크다운 표 안에서는 링크의 | 를 \| 로 적는다
  const link: string = linkText.replace(/\\$/, "").trim();
  const label: string = labelParts.join("|").trim();
  const [pathWithoutHeading] = link.split(/[#^]/);
  const target: string = pathWithoutHeading.trim().replace(MARKDOWN_EXTENSION, "");
  return { target, label: label === "" ? link : label };
}
