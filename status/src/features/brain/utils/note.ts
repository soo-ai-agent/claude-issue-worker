import type { BrainFile } from "@/features/brain/types/brain-file";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { Callout } from "@/features/brain/types/callout";
import { CalloutTone } from "@/features/brain/types/callout-tone";
import type { LinkPart } from "@/features/brain/types/link-part";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import type { PropertyValue } from "@/features/brain/types/property-value";

const WIKILINK: RegExp = /!?\[\[([^[\]\n]+?)\]\]/g;

/** 경로에서 확장자를 뗀 파일 이름입니다. Obsidian 은 이 이름으로 링크를 찾습니다. */
export function noteNameOf(path: string): string {
  return (path.split("/").pop() ?? path).replace(/\.md$/i, "");
}

/** 보관함(brain/) 바로 아래 폴더 이름입니다. 맨 위 노트는 빈 문자열입니다. */
export function folderOf(path: string): string {
  const segments: string[] = path.split("/").slice(1);
  return segments.length > 1 ? segments[0] : "";
}

function unquote(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2");
}

/**
 * 앞머리(--- 사이의 YAML)를 속성으로 읽습니다. Obsidian 속성 창이 쓰는 꼴만 읽습니다.
 * `키: 값`, `키: [가, 나]`, 그리고 다음 줄들의 `- 값` 목록입니다.
 *
 * @param text - 노트 원문.
 * @returns 속성과 앞머리를 뗀 본문.
 */
export function parseFrontmatter(text: string): { properties: Record<string, PropertyValue>; body: string } {
  const match: RegExpMatchArray | null = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (match === null) {
    return { properties: {}, body: text };
  }
  const properties: Record<string, PropertyValue> = {};
  let listKey: string | null = null;
  for (const line of match[1].split(/\r?\n/)) {
    const item: RegExpMatchArray | null = line.match(/^\s+-\s+(.*)$/) ?? line.match(/^-\s+(.*)$/);
    if (item !== null && listKey !== null) {
      const list: PropertyValue = properties[listKey];
      properties[listKey] = [...(typeof list === "string" ? [] : list), unquote(item[1])];
      continue;
    }
    const pair: RegExpMatchArray | null = line.match(/^([^\s:#][^:]*):\s*(.*)$/);
    if (pair === null) {
      continue;
    }
    const key: string = pair[1].trim();
    const value: string = pair[2].trim();
    listKey = value === "" ? key : null;
    if (value === "") {
      properties[key] = [];
    } else if (value.startsWith("[") && value.endsWith("]")) {
      properties[key] = value.slice(1, -1).split(",").map(unquote).filter((entry: string): boolean => entry !== "");
    } else {
      properties[key] = unquote(value);
    }
  }
  return { properties: properties, body: text.slice(match[0].length) };
}

/** [[ ]] 안의 글에서 노트 이름과 보일 글을 나눕니다. [[이름|별칭]], [[이름#제목]], [[폴더/이름]] 을 다룹니다. */
function parseTarget(inner: string): { target: string; label: string } {
  const bar: number = inner.indexOf("|");
  // 표 안에서는 | 를 \| 로 쓴다
  const link: string = (bar === -1 ? inner : inner.slice(0, bar)).replace(/\\$/, "");
  const alias: string = bar === -1 ? "" : inner.slice(bar + 1).trim();
  const target: string = noteNameOf(link.split(/[#^]/)[0].trim());
  return { target: target, label: alias !== "" ? alias : link.trim() };
}

/**
 * 글을 보통 글과 [[링크]] 조각으로 나눕니다. 화면에서 링크만 앱 안 링크로 바꿀 때 씁니다.
 * 같은 노트 안의 제목만 가리키는 [[#제목]] 은 글로 둡니다.
 */
export function splitWikilinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let last: number = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const { target, label }: { target: string; label: string } = parseTarget(match[1]);
    if (target === "") {
      continue;
    }
    const start: number = match.index ?? 0;
    if (start > last) {
      parts.push({ kind: LinkPartKind.TEXT, text: text.slice(last, start) });
    }
    parts.push({ kind: LinkPartKind.LINK, target: target, label: label });
    last = start + match[0].length;
  }
  if (last < text.length) {
    parts.push({ kind: LinkPartKind.TEXT, text: text.slice(last) });
  }
  return parts;
}

function stripCode(body: string): string {
  // Obsidian 처럼 코드 안의 [[ ]] 는 링크로 치지 않는다
  return body.replace(/```[\s\S]*?(```|$)/g, "").replace(/`[^`\n]*`/g, "");
}

/** 노트 하나를 속성, 태그, 링크, 낱말 수로 읽습니다. */
export function parseNote(file: BrainFile): BrainNote {
  const { properties, body }: { properties: Record<string, PropertyValue>; body: string } = parseFrontmatter(file.text);
  const tagValue: PropertyValue | undefined = properties.tags ?? properties.tag;
  const tags: string[] = (typeof tagValue === "string" ? tagValue.split(/[,\s]+/) : tagValue ?? [])
    .map((tag: string): string => tag.replace(/^#/, ""))
    .filter((tag: string): boolean => tag !== "");
  const links: string[] = splitWikilinks(stripCode(body)).flatMap(
    (part: LinkPart): string[] => (part.kind === LinkPartKind.LINK ? [part.target] : []),
  );
  return {
    path: file.path,
    name: noteNameOf(file.path),
    folder: folderOf(file.path),
    properties: properties,
    tags: tags,
    links: [...new Set(links)],
    words: body.split(/\s+/).filter((word: string): boolean => word !== "").length,
  };
}

const CALLOUT: RegExp = /^\[!([A-Za-z-]+)\][+-]?[ \t]*([^\n]*)/;

// Obsidian 콜아웃 종류와 그 별칭. 모르는 종류는 메모로 본다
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

/**
 * 인용 첫 줄의 Obsidian 콜아웃 표시([!note] 제목)를 읽습니다. GitHub 은 이 표시를 글자로 그대로 두어 화면에서 콜아웃으로 바꿉니다.
 *
 * @param text - 인용 안 첫 문단의 글.
 * @returns 콜아웃과 표시를 뗀 나머지 글. 콜아웃이 아니면 null.
 */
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
