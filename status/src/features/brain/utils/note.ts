import type { BrainFile } from "@/features/brain/types/brain-file";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { Callout } from "@/features/brain/types/callout";
import { CalloutTone } from "@/features/brain/types/callout-tone";
import type { LinkPart } from "@/features/brain/types/link-part";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import type { PropertyValue } from "@/features/brain/types/property-value";

const FRONTMATTER: RegExp = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const LIST_ITEM: RegExp = /^\s*-\s+(.*)$/;
const PROPERTY: RegExp = /^([^\s:#][^:]*):\s*(.*)$/;
const WIKILINK: RegExp = /!?\[\[([^[\]\n]+?)\]\]/g;
const CODE_BLOCK: RegExp = /```[\s\S]*?(```|$)/g;
const INLINE_CODE: RegExp = /`[^`\n]*`/g;

export function getNoteName(path: string): string {
  return (path.split("/").pop() ?? path).replace(/\.md$/i, "");
}

export function getTopFolder(path: string): string {
  const segments: string[] = path.split("/").slice(1);
  return segments.length > 1 ? segments[0] : "";
}

function removeQuotes(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2");
}

function readPropertyValue(value: string): PropertyValue {
  if (value.startsWith("[") && value.endsWith("]")) {
    return value.slice(1, -1).split(",").map(removeQuotes).filter((entry: string): boolean => entry !== "");
  }
  return removeQuotes(value);
}

// ponytail: Obsidian 속성 창이 쓰는 모양만 읽으므로 여러 줄 글이나 겹친 YAML 은 읽지 못한다
function readProperties(head: string): Record<string, PropertyValue> {
  const properties: Record<string, PropertyValue> = {};
  let openList: string[] | null = null;
  for (const line of head.split(/\r?\n/)) {
    const item: RegExpMatchArray | null = line.match(LIST_ITEM);
    if (item !== null && openList !== null) {
      openList.push(removeQuotes(item[1]));
      continue;
    }
    const pair: RegExpMatchArray | null = line.match(PROPERTY);
    if (pair === null) {
      continue;
    }
    const key: string = pair[1].trim();
    const value: string = pair[2].trim();
    if (value === "") {
      openList = [];
      properties[key] = openList;
    } else {
      openList = null;
      properties[key] = readPropertyValue(value);
    }
  }
  return properties;
}

export function parseFrontmatter(text: string): { properties: Record<string, PropertyValue>; body: string } {
  const match: RegExpMatchArray | null = text.match(FRONTMATTER);
  if (match === null) {
    return { properties: {}, body: text };
  }
  return { properties: readProperties(match[1]), body: text.slice(match[0].length) };
}

function parseWikilink(inner: string): { target: string; label: string } {
  const [linkText, ...aliasParts]: string[] = inner.split("|");
  // 마크다운 표 안에서는 링크의 | 를 \| 로 적는다
  const link: string = linkText.replace(/\\$/, "");
  const alias: string = aliasParts.join("|").trim();
  const target: string = getNoteName(link.split(/[#^]/)[0].trim());
  return { target: target, label: alias !== "" ? alias : link.trim() };
}

export function splitWikilinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let textStart: number = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const { target, label }: { target: string; label: string } = parseWikilink(match[1]);
    if (target === "") {
      continue;
    }
    const linkStart: number = match.index ?? 0;
    if (linkStart > textStart) {
      parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart, linkStart) });
    }
    parts.push({ kind: LinkPartKind.LINK, target: target, label: label });
    textStart = linkStart + match[0].length;
  }
  if (textStart < text.length) {
    parts.push({ kind: LinkPartKind.TEXT, text: text.slice(textStart) });
  }
  return parts;
}

function removeCode(body: string): string {
  return body.replace(CODE_BLOCK, "").replace(INLINE_CODE, "");
}

function readTags(properties: Readonly<Record<string, PropertyValue>>): string[] {
  const value: PropertyValue = properties.tags ?? properties.tag ?? [];
  const names: readonly string[] = typeof value === "string" ? value.split(/[,\s]+/) : value;
  return names.map((name: string): string => name.replace(/^#/, "")).filter((name: string): boolean => name !== "");
}

function readLinkedNames(body: string): string[] {
  const names: string[] = splitWikilinks(removeCode(body)).flatMap(
    (part: LinkPart): string[] => (part.kind === LinkPartKind.LINK ? [part.target] : []),
  );
  return [...new Set(names)];
}

function countWords(body: string): number {
  return body.split(/\s+/).filter((word: string): boolean => word !== "").length;
}

export function parseNote(file: BrainFile): BrainNote {
  const { properties, body }: { properties: Record<string, PropertyValue>; body: string } = parseFrontmatter(file.text);
  return {
    path: file.path,
    name: getNoteName(file.path),
    folder: getTopFolder(file.path),
    properties: properties,
    tags: readTags(properties),
    linkedNames: readLinkedNames(body),
    wordCount: countWords(body),
  };
}

const CALLOUT: RegExp = /^\[!([A-Za-z-]+)\][+-]?[ \t]*([^\n]*)/;

const CALLOUT_KINDS: Readonly<Record<string, { label: string; tone: CalloutTone }>> = {
  note: { label: "메모", tone: CalloutTone.INFO },
  info: { label: "정보", tone: CalloutTone.INFO },
  abstract: { label: "요약", tone: CalloutTone.INFO },
  summary: { label: "요약", tone: CalloutTone.INFO },
  tldr: { label: "요약", tone: CalloutTone.INFO },
  todo: { label: "할 일", tone: CalloutTone.INFO },
  question: { label: "질문", tone: CalloutTone.INFO },
  faq: { label: "질문", tone: CalloutTone.INFO },
  example: { label: "예시", tone: CalloutTone.INFO },
  quote: { label: "인용", tone: CalloutTone.INFO },
  tip: { label: "팁", tone: CalloutTone.OK },
  hint: { label: "팁", tone: CalloutTone.OK },
  important: { label: "중요", tone: CalloutTone.OK },
  success: { label: "완료", tone: CalloutTone.OK },
  check: { label: "완료", tone: CalloutTone.OK },
  done: { label: "완료", tone: CalloutTone.OK },
  warning: { label: "주의", tone: CalloutTone.WARN },
  caution: { label: "주의", tone: CalloutTone.WARN },
  attention: { label: "주의", tone: CalloutTone.WARN },
  danger: { label: "위험", tone: CalloutTone.DANGER },
  error: { label: "오류", tone: CalloutTone.DANGER },
  failure: { label: "실패", tone: CalloutTone.DANGER },
  fail: { label: "실패", tone: CalloutTone.DANGER },
  bug: { label: "버그", tone: CalloutTone.DANGER },
};

export function parseCallout(text: string): { callout: Callout; rest: string } | null {
  const match: RegExpMatchArray | null = text.match(CALLOUT);
  if (match === null) {
    return null;
  }
  const type: string = match[1].toLowerCase();
  const kind: { label: string; tone: CalloutTone } = CALLOUT_KINDS[type] ?? CALLOUT_KINDS.note;
  return {
    callout: { type: type, label: kind.label, tone: kind.tone, title: match[2].trim() },
    rest: text.slice(match[0].length).replace(/^\r?\n/, ""),
  };
}
