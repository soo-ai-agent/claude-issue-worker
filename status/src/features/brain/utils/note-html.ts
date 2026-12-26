import { brainNotePath } from "@/config/paths";
import type { Callout } from "@/features/brain/types/callout";
import type { LinkPart } from "@/features/brain/types/link-part";
import { LinkPartKind } from "@/features/brain/types/link-part-kind";
import { parseCallout, splitWikilinks } from "@/features/brain/utils/note";

/** 다듬은 HTML 에 붙일 CSS 클래스 이름입니다. 노트 화면의 CSS 모듈이 정한 이름을 받아요. */
export interface NoteHtmlClasses {
  readonly wikilink: string;
  readonly ghost: string;
  readonly callout: string;
  readonly calloutTitle: string;
}

/**
 * 글자 속 [[링크]] 를 앱 안 링크로 바꿉니다.
 * 노트 글을 HTML 로 끼워 넣지 않고 글자 노드를 나눠 a 요소를 만들어 넣으므로, 노트에 쓴 태그가 실행되지 않습니다.
 */
function linkWikilinks(page: Document, resolve: (name: string) => string | null, classes: NoteHtmlClasses): void {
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
        element.setAttribute("href", `#${brainNotePath(path)}`);
        element.dataset.note = path;
      }
      fragment.append(element);
    }
    text.replaceWith(fragment);
  }
}

// GitHub 이 글자로 남긴 Obsidian 콜아웃(> [!note] 제목)을 콜아웃 상자로 바꾼다
function boxCallout(page: Document, quote: Element, classes: NoteHtmlClasses): void {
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

// 위의 속성 칸과 제목이 이미 보여 주는 앞머리 표와 첫 제목을 뺀다
function dropShownParts(page: Document, title: string, hasProperties: boolean): void {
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

/**
 * GitHub 이 그린 노트 HTML 을 노트 화면에 맞게 다듬은 HTML 로 돌려줍니다.
 * 앞머리 표와 첫 제목을 빼고, 콜아웃을 상자로, 글자 속 [[링크]] 를 앱 안 링크로 바꿔요.
 *
 * 화면에 그려진 요소는 건드리지 않습니다. 받은 HTML 글자를 화면에 붙지 않은 문서(DOMParser)로 읽어 그 안에서만 고치고,
 * 다시 글자로 돌려줘요. 그 글자를 화면에 넣는 일은 React 가 합니다.
 *
 * @param html - GitHub 이 그려 준 HTML.
 * @param title - 노트 이름. 본문 첫 제목이 이것과 같으면 뺍니다.
 * @param hasProperties - 노트에 앞머리 속성이 있는지. 있으면 맨 앞의 속성 표를 뺍니다.
 * @param resolve - 노트 이름으로 경로를 찾는 함수. 없는 노트면 null.
 * @param classes - 링크와 콜아웃에 붙일 CSS 클래스 이름.
 */
export function noteHtmlOf(html: string, title: string, hasProperties: boolean, resolve: (name: string) => string | null, classes: NoteHtmlClasses): string {
  // body 를 먼저 열어 둔다. 그래야 HTML 이 style 이나 meta 로 시작해도 head 로 옮겨지지 않고 본문에 남는다
  const page: Document = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  dropShownParts(page, title, hasProperties);
  page.body.querySelectorAll("blockquote").forEach((quote: Element): void => boxCallout(page, quote, classes));
  linkWikilinks(page, resolve, classes);
  return page.body.innerHTML;
}
