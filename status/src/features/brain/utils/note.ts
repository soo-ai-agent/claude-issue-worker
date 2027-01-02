import { type BrainNote, LinkPartKind, type PropertyValue } from "@/features/brain/types";
import { isBinaryPath } from "@/lib/github/contents";
import { FRONTMATTER } from "@/utils/frontmatter";

type Properties = Record<string, PropertyValue>;

interface NoteFile {
  path: string;
  text: string;
}

interface NoteParts {
  properties: Properties;
  body: string;
}

interface Wikilink {
  target: string;
  label: string;
}

export const MARKDOWN_EXTENSION: RegExp = /\.md$/i;
export const SKILL_FOLDER: string = "에이전트 스킬";
// 예: skills/web/react/SKILL.md
const SKILL_FILE_END: RegExp = /\/SKILL\.md$/;

export function parseNote(file: NoteFile): BrainNote {
  const { properties, body }: NoteParts = splitProperties(file.text);
  return {
    path: file.path,
    name: getNoteName(file.path),
    folder: getTopFolder(file.path),
    properties,
    linkedNames: readLinkedNames(body),
    mentionedNames: readMentionedNames(body),
    wordCount: body.split(/\s+/).filter((word: string): boolean => word !== "").length,
  };
}

// 스킬의 본문에 있는 [[ ]] 는 셸 코드나 보기라서 링크로 읽지 않는다
export function parseSkill(file: NoteFile): BrainNote {
  return { ...parseNote(file), folder: SKILL_FOLDER, linkedNames: [] };
}

// 스킬은 파일 이름이 모두 SKILL.md 라서 폴더 이름으로 부른다. 예: skills/web/react/SKILL.md -> skills/web/react.md
export function getNamedPath(path: string): string {
  return path.replace(SKILL_FILE_END, ".md");
}

export function getNoteName(path: string): string {
  const namedPath: string = getNamedPath(path);
  const fileName: string = namedPath.slice(namedPath.lastIndexOf("/") + 1);
  return fileName.replace(MARKDOWN_EXTENSION, "");
}

function getTopFolder(path: string): string {
  const names: string[] = path.split("/");
  return names.length > 2 ? names[1] : "";
}

function splitProperties(text: string): NoteParts {
  const [head = "", propertyText = ""]: string[] = text.match(FRONTMATTER) ?? [];
  return { properties: readProperties(propertyText), body: text.slice(head.length) };
}

// 예: "repo: storefront-web"
const PROPERTY: RegExp = /^([^\s:#][^:]*):\s*(.*)$/;
// 예: "  - hub"
const LIST_ITEM: RegExp = /^\s*-\s+(.*)$/;

// ponytail: Obsidian 속성 창이 쓰는 모양만 읽으므로 여러 줄 글이나 겹친 YAML 은 읽지 못한다
function readProperties(text: string): Properties {
  const properties: Properties = {};
  let openList: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const item: RegExpMatchArray | null = line.match(LIST_ITEM);
    if (item !== null) {
      openList.push(removeQuotes(item[1]));
      continue;
    }
    const property: RegExpMatchArray | null = line.match(PROPERTY);
    if (property === null) {
      continue;
    }
    const name: string = property[1].trim();
    const value: string = property[2].trim();
    openList = [];
    properties[name] = value === "" ? openList : readPropertyValue(value);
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

// 예: **react**, `ts-types`. `react` 처럼 - 가 없는 코드는 스킬이 아니라 패키지나 명령의 이름일 때가 많아 뺀다
const SKILL_MENTION: RegExp = /\*\*([a-z0-9][a-z0-9-]*)\*\*|`([a-z0-9]+(?:-[a-z0-9]+)+)`/g;

function readMentionedNames(body: string): string[] {
  const mentions: RegExpExecArray[] = [...body.replace(CODE_BLOCK, "").matchAll(SKILL_MENTION)];
  return [...new Set(mentions.map(([, boldName, codeName]: RegExpExecArray): string => boldName ?? codeName))];
}

export type LinkPart = { kind: LinkPartKind.TEXT; text: string } | ({ kind: LinkPartKind.LINK } & Wikilink);

// 예: [[주문]], [[주문#흐름]], [[주문|주문 흐름]]
const WIKILINK: RegExp = /!?\[\[([^[\]\n]+?)\]\]/g;

export function splitWikilinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let textStart: number = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const { target, label }: Wikilink = parseWikilink(match[1]);
    if (target === "" || isAttachment(target)) {
      continue;
    }
    parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart, match.index) });
    parts.push({ kind: LinkPartKind.LINK, target, label });
    textStart = match.index + match[0].length;
  }
  parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart) });
  return parts;
}

// SVG 는 글로 열 수 있어 isBinaryPath 가 고르지 않는다
function isAttachment(target: string): boolean {
  return isBinaryPath(target) || target.toLowerCase().endsWith(".svg");
}

function parseWikilink(inner: string): Wikilink {
  const [linkText, ...labelParts]: string[] = inner.split("|");
  // 마크다운 표 안에서는 링크의 | 를 \| 로 적는다
  const link: string = linkText.replace(/\\$/, "").trim();
  const label: string = labelParts.join("|").trim();
  const [pathWithoutHeading]: string[] = link.split(/[#^]/);
  const target: string = pathWithoutHeading.trim().replace(MARKDOWN_EXTENSION, "");
  return { target, label: label === "" ? link : label };
}
