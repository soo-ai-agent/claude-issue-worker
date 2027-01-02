import styles from "@/features/brain/components/note-view.module.css";
import { findNotePath } from "@/features/brain/utils/graph";
import { splitWikilinks, type LinkPart } from "@/features/brain/utils/note";
import { type BrainNote, CalloutTone, LinkPartKind } from "@/features/brain/types";

export function makeNoteHtml(html: string, noteName: string, hasProperties: boolean, notes: readonly BrainNote[]): string {
  // body 를 먼저 열지 않으면 HTML 맨 앞의 style 이나 meta 가 head 로 옮겨져 사라진다
  const page: Document = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  removeProperties(page, hasProperties);
  removeTitle(page, noteName);
  page.body.querySelectorAll("blockquote").forEach(changeQuoteToCallout);
  changeWikilinksToLinks(page, notes);
  return page.body.innerHTML;
}

function getContent(page: Document): Element {
  return page.body.querySelector("article") ?? page.body;
}

function removeProperties(page: Document, hasProperties: boolean): void {
  page.body.querySelectorAll("table[data-table-type='yaml-metadata']").forEach((table: Element): void => table.remove());
  // GitHub 은 앞머리를 머리줄(thead) 없는 표로 맨 앞에 그린다
  const first: Element | null = getContent(page).firstElementChild;
  if (hasProperties && first !== null && first.matches("markdown-accessiblity-table, table") && first.querySelector("thead") === null) {
    first.remove();
  }
}

function removeTitle(page: Document, noteName: string): void {
  const first: Element | null = getContent(page).firstElementChild;
  if (first !== null && first.matches(".markdown-heading, h1") && first.textContent.trim() === noteName) {
    first.remove();
  }
}

// 노트에 쓴 태그가 실행되지 않게, HTML 로 끼워 넣지 않고 글자 노드만 나눠 바꾼다
function changeWikilinksToLinks(page: Document, notes: readonly BrainNote[]): void {
  for (const text of findWikilinkTexts(page)) {
    const parts: (string | HTMLElement)[] = splitWikilinks(text.data).map((part: LinkPart): string | HTMLElement => {
      if (part.kind === LinkPartKind.TEXT) {
        return part.text;
      }
      return makeWikilink(page, part.label, findNotePath(notes, part.target));
    });
    text.replaceWith(...parts);
  }
}

function findWikilinkTexts(page: Document): Text[] {
  const walker: TreeWalker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let text: Node | null = walker.nextNode(); text instanceof Text; text = walker.nextNode()) {
    const isInLinkOrCode: boolean = text.parentElement?.closest("a, code, pre") !== null;
    if (text.data.includes("[[") && !isInLinkOrCode) {
      texts.push(text);
    }
  }
  return texts;
}

function makeWikilink(page: Document, label: string, path: string): HTMLElement {
  if (path === "") {
    const ghost: HTMLSpanElement = page.createElement("span");
    ghost.textContent = label;
    ghost.className = styles.ghost;
    ghost.title = "아직 없는 노트예요";
    return ghost;
  }
  const link: HTMLAnchorElement = page.createElement("a");
  link.textContent = label;
  link.className = styles.wikilink;
  link.setAttribute("href", `#/brain?note=${encodeURIComponent(path)}`);
  return link;
}

function changeQuoteToCallout(quote: Element): void {
  const paragraph: Element | null = quote.querySelector(":scope > p:first-child");
  if (paragraph === null || !(paragraph.firstChild instanceof Text)) {
    return;
  }
  const text: Text = paragraph.firstChild;
  const parsed: ParsedCallout | null = parseCallout(text.data);
  if (parsed === null) {
    return;
  }

  text.data = parsed.rest;
  if (paragraph.textContent.trim() === "") {
    paragraph.remove();
  }

  quote.prepend(makeCalloutTitle(quote.ownerDocument, parsed.callout));
  quote.classList.add(styles.callout);
  quote.setAttribute("data-tone", parsed.callout.tone);
}

function makeCalloutTitle(page: Document, callout: Callout): HTMLElement {
  const title: HTMLParagraphElement = page.createElement("p");
  title.className = styles.calloutTitle;
  const label: HTMLElement = page.createElement("strong");
  label.textContent = callout.label;
  title.append(label);
  if (callout.title !== "") {
    title.append(` ${callout.title}`);
  }
  return title;
}

interface CalloutKind {
  label: string;
  tone: CalloutTone;
}

interface Callout extends CalloutKind {
  title: string;
}

interface ParsedCallout {
  callout: Callout;
  rest: string;
}

const CALLOUT_KINDS: Record<string, CalloutKind> = {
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

// "[!note] 제목\n나머지 글" -> 종류 note, 제목, 나머지 글
const CALLOUT: RegExp = /^\[!([A-Za-z-]+)\][+-]?[ \t]*([^\n]*)/;

export function parseCallout(text: string): ParsedCallout | null {
  const match: RegExpMatchArray | null = text.match(CALLOUT);
  if (match === null) {
    return null;
  }
  const type: string = match[1].toLowerCase();
  const kind: CalloutKind = Object.hasOwn(CALLOUT_KINDS, type) ? CALLOUT_KINDS[type] : CALLOUT_KINDS.note;
  return {
    callout: { label: kind.label, tone: kind.tone, title: match[2].trim() },
    rest: text.slice(match[0].length).replace(/^\r?\n/, ""),
  };
}
