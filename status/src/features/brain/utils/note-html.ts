import { getBrainNotePath } from "@/config/paths";
import type { Callout } from "@/features/brain/types/callout";
import type { LinkPart } from "@/features/brain/types/link-part";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import { parseCallout, splitWikilinks } from "@/features/brain/utils/note";

export interface NoteHtmlClasses {
  readonly wikilink: string;
  readonly ghost: string;
  readonly callout: string;
  readonly calloutTitle: string;
}

// 노트에 쓴 태그가 실행되지 않게, HTML 로 끼워 넣지 않고 글자 노드만 나눠 바꾼다
function changeWikilinksToLinks(page: Document, resolve: (name: string) => string | null, classes: NoteHtmlClasses): void {
  const walker: TreeWalker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text: Text = walker.currentNode as Text;
    if (text.data.includes("[[") && text.parentElement?.closest("a, code, pre") === null) {
      texts.push(text);
    }
  }
  for (const text of texts) {
    const parts: LinkPart[] = splitWikilinks(text.data);
    const fragment: DocumentFragment = page.createDocumentFragment();
    for (const part of parts) {
      if (part.kind === LinkPartKind.TEXT) {
        fragment.append(part.text);
        continue;
      }
      const path: string | null = resolve(part.target);
      const element: HTMLElement = page.createElement(path === null ? "span" : "a");
      element.textContent = part.label;
      if (path === null) {
        element.className = classes.ghost;
        element.title = "아직 없는 노트예요";
      } else {
        element.className = classes.wikilink;
        element.setAttribute("href", `#${getBrainNotePath(path)}`);
        element.dataset.note = path;
      }
      fragment.append(element);
    }
    text.replaceWith(fragment);
  }
}

function changeQuoteToCallout(page: Document, quote: Element, classes: NoteHtmlClasses): void {
  const paragraph: Element | null = quote.firstElementChild;
  const text: ChildNode | null | undefined = paragraph?.tagName === "P" ? paragraph.firstChild : null;
  if (paragraph === null || !(text instanceof Text)) {
    return;
  }
  const parsed: { callout: Callout; rest: string } | null = parseCallout(text.data);
  if (parsed === null) {
    return;
  }
  text.data = parsed.rest;
  if (paragraph.textContent?.trim() === "") {
    paragraph.remove();
  }
  const head: HTMLParagraphElement = page.createElement("p");
  head.className = classes.calloutTitle;
  const label: HTMLElement = page.createElement("strong");
  label.textContent = parsed.callout.label;
  head.append(label);
  if (parsed.callout.title !== "") {
    head.append(` ${parsed.callout.title}`);
  }
  quote.prepend(head);
  quote.classList.add(classes.callout);
  quote.setAttribute("data-tone", parsed.callout.tone);
}

function removePropertiesAndTitle(page: Document, title: string, hasProperties: boolean): void {
  const body: Element = page.body.querySelector("article") ?? page.body;
  page.body.querySelectorAll("table[data-table-type='yaml-metadata']").forEach((table: Element): void => table.remove());
  // GitHub 은 앞머리를 머리줄(thead) 없는 표로 맨 앞에 그린다
  const first: Element | null = body.firstElementChild;
  if (hasProperties && first !== null && first.matches("markdown-accessiblity-table, table") && first.querySelector("thead") === null) {
    first.remove();
  }
  const heading: Element | null = body.firstElementChild;
  if (heading !== null && heading.matches(".markdown-heading, h1") && heading.textContent?.trim() === title) {
    heading.remove();
  }
}

export function makeNoteHtml(html: string, title: string, hasProperties: boolean, resolve: (name: string) => string | null, classes: NoteHtmlClasses): string {
  // body 를 먼저 열지 않으면 HTML 맨 앞의 style 이나 meta 가 head 로 옮겨져 사라진다
  const page: Document = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  removePropertiesAndTitle(page, title, hasProperties);
  page.body.querySelectorAll("blockquote").forEach((quote: Element): void => changeQuoteToCallout(page, quote, classes));
  changeWikilinksToLinks(page, resolve, classes);
  return page.body.innerHTML;
}
