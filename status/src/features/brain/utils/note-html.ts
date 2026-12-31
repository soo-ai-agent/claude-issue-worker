import { getBrainNotePath } from "@/config/paths";
import styles from "@/features/brain/components/note-view.module.css";
import { findNotePath } from "@/features/brain/utils/graph";
import { splitWikilinks } from "@/features/brain/utils/note";
import type { BrainNote } from "@/features/brain/types/brain-note";
import { CalloutTone } from "@/features/brain/types/callout-tone";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";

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
  const isTable: boolean | undefined = first?.matches("markdown-accessiblity-table, table");
  if (hasProperties && isTable && first?.querySelector("thead") === null) {
    first.remove();
  }
}

function removeTitle(page: Document, noteName: string): void {
  const first: Element | null = getContent(page).firstElementChild;
  if (first?.matches(".markdown-heading, h1") && first.textContent?.trim() === noteName) {
    first.remove();
  }
}

// 노트에 쓴 태그가 실행되지 않게, HTML 로 끼워 넣지 않고 글자 노드만 나눠 바꾼다
function changeWikilinksToLinks(page: Document, notes: readonly BrainNote[]): void {
  for (const text of findWikilinkTexts(page)) {
    const parts: (string | HTMLElement)[] = splitWikilinks(text.data).map((part): string | HTMLElement => {
      if (part.kind === LinkPartKind.TEXT) {
        return part.text;
      }
      return makeWikilink(part.label, findNotePath(notes, part.target));
    });
    text.replaceWith(...parts);
  }
}

function findWikilinkTexts(page: Document): Text[] {
  const walker: TreeWalker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text: Text = walker.currentNode as Text;
    const isInLinkOrCode: boolean = text.parentElement?.closest("a, code, pre") !== null;
    if (text.data.includes("[[") && !isInLinkOrCode) {
      texts.push(text);
    }
  }
  return texts;
}

function makeWikilink(label: string, path: string | undefined): HTMLElement {
  if (path === undefined) {
    const ghost: HTMLSpanElement = document.createElement("span");
    ghost.textContent = label;
    ghost.className = styles.ghost;
    ghost.title = "아직 없는 노트예요";
    return ghost;
  }
  const link: HTMLAnchorElement = document.createElement("a");
  link.textContent = label;
  link.className = styles.wikilink;
  link.setAttribute("href", `#${getBrainNotePath(path)}`);
  link.dataset.note = path;
  return link;
}

function changeQuoteToCallout(quote: Element): void {
  const paragraph: Element | null = quote.firstElementChild;
  const text: ChildNode | null | undefined = paragraph?.firstChild;
  if (paragraph?.tagName !== "P" || !(text instanceof Text)) {
    return;
  }
  const parsed = parseCallout(text.data);
  if (parsed === null) {
    return;
  }

  text.data = parsed.rest;
  if (paragraph.textContent?.trim() === "") {
    paragraph.remove();
  }

  quote.prepend(makeCalloutTitle(parsed.callout));
  quote.classList.add(styles.callout);
  quote.setAttribute("data-tone", parsed.callout.tone);
}

function makeCalloutTitle(callout: Callout): HTMLElement {
  const title: HTMLParagraphElement = document.createElement("p");
  title.className = styles.calloutTitle;
  const label: HTMLElement = document.createElement("strong");
  label.textContent = callout.label;
  title.append(label);
  if (callout.title !== "") {
    title.append(` ${callout.title}`);
  }
  return title;
}

interface Callout {
  label: string;
  tone: CalloutTone;
  title: string;
}

const CALLOUT_KINDS: Record<string, { label: string; tone: CalloutTone }> = {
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

export function parseCallout(text: string): { callout: Callout; rest: string } | null {
  const match: RegExpMatchArray | null = text.match(CALLOUT);
  if (match === null) {
    return null;
  }
  const type: string = match[1].toLowerCase();
  const kind = Object.hasOwn(CALLOUT_KINDS, type) ? CALLOUT_KINDS[type] : CALLOUT_KINDS.note;
  return {
    callout: { label: kind.label, tone: kind.tone, title: match[2].trim() },
    rest: text.slice(match[0].length).replace(/^\r?\n/, ""),
  };
}
