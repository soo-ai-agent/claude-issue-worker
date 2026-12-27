import { getBrainNotePath } from "@/config/paths";
import type { Callout } from "@/features/brain/types/callout";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import { parseCallout, splitWikilinks } from "@/features/brain/utils/note";

export interface NoteHtmlClasses {
  wikilink: string;
  ghost: string;
  callout: string;
  calloutTitle: string;
}

function findWikilinkTexts(page: Document): Text[] {
  const walker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (text.data.includes("[[") && text.parentElement?.closest("a, code, pre") === null) {
      texts.push(text);
    }
  }
  return texts;
}

function makeWikilink(
  page: Document,
  label: string,
  path: string | null,
  classes: NoteHtmlClasses,
): HTMLElement {
  if (path === null) {
    const ghost = page.createElement("span");
    ghost.textContent = label;
    ghost.className = classes.ghost;
    ghost.title = "아직 없는 노트예요";
    return ghost;
  }
  const link = page.createElement("a");
  link.textContent = label;
  link.className = classes.wikilink;
  link.setAttribute("href", `#${getBrainNotePath(path)}`);
  link.dataset.note = path;
  return link;
}

// 노트에 쓴 태그가 실행되지 않게, HTML 로 끼워 넣지 않고 글자 노드만 나눠 바꾼다
function changeWikilinksToLinks(
  page: Document,
  findNotePath: (name: string) => string | null,
  classes: NoteHtmlClasses,
) {
  for (const text of findWikilinkTexts(page)) {
    const nodes = splitWikilinks(text.data).map((part) =>
      part.kind === LinkPartKind.TEXT
        ? part.text
        : makeWikilink(page, part.label, findNotePath(part.target), classes),
    );
    text.replaceWith(...nodes);
  }
}

function makeCalloutTitle(
  page: Document,
  callout: Callout,
  className: string,
): HTMLParagraphElement {
  const title = page.createElement("p");
  title.className = className;
  const label = page.createElement("strong");
  label.textContent = callout.label;
  title.append(label);
  if (callout.title !== "") {
    title.append(` ${callout.title}`);
  }
  return title;
}

function changeQuoteToCallout(page: Document, quote: Element, classes: NoteHtmlClasses) {
  const paragraph = quote.firstElementChild;
  if (paragraph === null || paragraph.tagName !== "P") {
    return;
  }
  const text = paragraph.firstChild;
  if (!(text instanceof Text)) {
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
  quote.prepend(makeCalloutTitle(page, parsed.callout, classes.calloutTitle));
  quote.classList.add(classes.callout);
  quote.setAttribute("data-tone", parsed.callout.tone);
}

function removePropertiesAndTitle(page: Document, title: string, hasProperties: boolean) {
  const body = page.body.querySelector("article") ?? page.body;
  page.body
    .querySelectorAll("table[data-table-type='yaml-metadata']")
    .forEach((table) => table.remove());
  // GitHub 은 앞머리를 머리줄(thead) 없는 표로 맨 앞에 그린다
  const first = body.firstElementChild;
  if (
    hasProperties &&
    first !== null &&
    first.matches("markdown-accessiblity-table, table") &&
    first.querySelector("thead") === null
  ) {
    first.remove();
  }
  const heading = body.firstElementChild;
  if (
    heading !== null &&
    heading.matches(".markdown-heading, h1") &&
    heading.textContent?.trim() === title
  ) {
    heading.remove();
  }
}

export function makeNoteHtml(
  html: string,
  title: string,
  hasProperties: boolean,
  findNotePath: (name: string) => string | null,
  classes: NoteHtmlClasses,
): string {
  // body 를 먼저 열지 않으면 HTML 맨 앞의 style 이나 meta 가 head 로 옮겨져 사라진다
  const page = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  removePropertiesAndTitle(page, title, hasProperties);
  page.body
    .querySelectorAll("blockquote")
    .forEach((quote) => changeQuoteToCallout(page, quote, classes));
  changeWikilinksToLinks(page, findNotePath, classes);
  return page.body.innerHTML;
}
