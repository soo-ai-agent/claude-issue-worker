// 노트 파일의 글을 읽어 이름, 속성, 링크로 나눈다

import { type BrainNote, LinkPartKind, type PropertyValue } from "@/features/brain/types";

type Properties = Record<string, PropertyValue>;

export function parseNote(file: { path: string; text: string }): BrainNote {
  const { properties, body } = splitProperties(file.text);
  return {
    path: file.path,
    name: getNoteName(file.path),
    folder: getTopFolder(file.path),
    properties,
    tags: readTags(properties),
    linkedNames: readLinkedNames(body),
    wordCount: body.split(/\s+/).filter((word) => word !== "").length,
  };
}

// brain/ADR/ADR-001.md -> ADR-001
export function getNoteName(path: string): string {
  const fileName = path.slice(path.lastIndexOf("/") + 1);
  return fileName.replace(/\.md$/i, "");
}

// brain/ADR/ADR-001.md -> ADR, brain/Main.md -> 빈 글
function getTopFolder(path: string): string {
  const names = path.split("/");
  return names.length > 2 ? names[1] : "";
}

// 노트 맨 앞에서 --- 두 줄 사이에 적은 것이 속성이고, 그 뒤가 본문이다
const PROPERTIES_BLOCK = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

function splitProperties(text: string): { properties: Properties; body: string } {
  const match = text.match(PROPERTIES_BLOCK);
  if (match === null) {
    return { properties: {}, body: text };
  }
  return { properties: readProperties(match[1]), body: text.slice(match[0].length) };
}

// 속성 한 줄. 예: "repo: storefront-web"
const PROPERTY = /^([^\s:#][^:]*):\s*(.*)$/;
// 속성 이름 아래에 이어지는 목록 한 줄. 예: "  - hub"
const LIST_ITEM = /^\s*-\s+(.*)$/;

// ponytail: Obsidian 속성 창이 쓰는 모양만 읽으므로 여러 줄 글이나 겹친 YAML 은 읽지 못한다
function readProperties(text: string): Properties {
  const properties: Properties = {};
  let openList: string[] | undefined;
  for (const line of text.split(/\r?\n/)) {
    const item = line.match(LIST_ITEM);
    if (item !== null && openList !== undefined) {
      openList.push(removeQuotes(item[1]));
      continue;
    }
    const property = line.match(PROPERTY);
    if (property === null) {
      continue;
    }
    const name = property[1].trim();
    const value = property[2].trim();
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
    return value
      .slice(1, -1)
      .split(",")
      .map(removeQuotes)
      .filter((item) => item !== "");
  }
  return removeQuotes(value);
}

// 글을 감싼 " " 나 ' ' 를 뗀다
function removeQuotes(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2");
}

function readTags(properties: Properties): string[] {
  const value = properties.tags ?? properties.tag ?? [];
  const names = typeof value === "string" ? value.split(/[,\s]+/) : value;
  return names.map((name) => name.replace(/^#/, "")).filter((name) => name !== "");
}

// ``` 로 감싼 여러 줄 코드와 ` 로 감싼 한 줄 코드
const CODE_BLOCK = /```[\s\S]*?(```|$)/g;
const INLINE_CODE = /`[^`\n]*`/g;

// 코드 안에 적은 [[ ]] 는 링크로 세지 않는다
function readLinkedNames(body: string): string[] {
  const bodyWithoutCode = body.replace(CODE_BLOCK, "").replace(INLINE_CODE, "");
  const names = new Set<string>();
  for (const part of splitWikilinks(bodyWithoutCode)) {
    if (part.kind === LinkPartKind.LINK) {
      names.add(part.target);
    }
  }
  return [...names];
}

type LinkPart =
  | { kind: LinkPartKind.TEXT; text: string }
  | { kind: LinkPartKind.LINK; target: string; label: string };

// 다른 노트로 가는 링크. 예: [[주문]], [[주문#흐름]], [[주문|주문 흐름]]
const WIKILINK = /!?\[\[([^[\]\n]+?)\]\]/g;

// "앞 [[주문]] 뒤" -> 글 "앞 ", 링크 "주문", 글 " 뒤"
export function splitWikilinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let textStart = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const { target, label } = parseWikilink(match[1]);
    if (target === "") {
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

// "주문#흐름|주문 흐름" -> 가리키는 노트 "주문", 보일 글 "주문 흐름"
function parseWikilink(inner: string): { target: string; label: string } {
  const [linkText, ...labelParts] = inner.split("|");
  // 마크다운 표 안에서는 링크의 | 를 \| 로 적는다
  const link = linkText.replace(/\\$/, "").trim();
  const label = labelParts.join("|").trim();
  const target = getNoteName(link.split(/[#^]/)[0].trim());
  return { target, label: label === "" ? link : label };
}
