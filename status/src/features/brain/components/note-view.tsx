import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type MouseEvent, type RefObject, useEffect, useRef } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { brainNotePath } from "@/config/dashboard";
import { useGetNoteView } from "@/features/brain/hooks/use-get-note-view";
import { type BrainNote, type LinkPart, LinkPartKind, type PropertyValue } from "@/features/brain/types/brain";
import { noteNameOf, splitWikilinks } from "@/features/brain/utils/note";
import styles from "@styles/features/brain/components/note-view.module.css";

interface NoteViewProps {
  readonly branch: string;
  readonly path: string;
  // 읽기 한도를 넘어 앞머리와 링크를 읽지 않은 노트는 없다
  readonly note: BrainNote | undefined;
  readonly backlinks: readonly BrainNote[];
  readonly resolve: (name: string) => string | null;
  readonly onOpen: (path: string) => void;
}

/**
 * GitHub 이 그린 HTML 의 글자 속 [[링크]] 를 앱 안 링크로 바꿉니다.
 * 노트 글을 HTML 로 끼워 넣지 않고 글자 노드를 나눠 a 요소를 만들어 넣으므로, 노트에 쓴 태그가 실행되지 않습니다.
 */
function linkWikilinks(root: HTMLElement, resolve: (name: string) => string | null): void {
  // 앞머리는 위의 속성 칸이 보여 주므로 GitHub 이 그린 앞머리 표는 뺀다
  root.querySelectorAll("table[data-table-type='yaml-metadata']").forEach((table: Element): void => table.remove());
  const walker: TreeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text: Text = walker.currentNode as Text;
    if (text.data.includes("[[") && text.parentElement?.closest("a, code, pre") === null) {
      texts.push(text);
    }
  }
  for (const text of texts) {
    const parts: LinkPart[] = splitWikilinks(text.data);
    const fragment: DocumentFragment = document.createDocumentFragment();
    for (const part of parts) {
      if (part.kind === LinkPartKind.TEXT) {
        fragment.append(part.text);
        continue;
      }
      const path: string | null = resolve(part.target);
      const element: HTMLElement = document.createElement(path === null ? "span" : "a");
      element.textContent = part.label;
      if (path === null) {
        element.className = styles.ghost;
        element.title = "아직 없는 노트예요";
      } else {
        element.className = styles.wikilink;
        element.setAttribute("href", `#${brainNotePath(path)}`);
        element.dataset.note = path;
      }
      fragment.append(element);
    }
    text.replaceWith(fragment);
  }
}

function PropertyValueView({ name, value }: { name: string; value: PropertyValue }): JSX.Element {
  if (typeof value === "string") {
    return <>{value}</>;
  }
  const isTags: boolean = name === "tags" || name === "tag";
  return (
    <ul className={styles.chips}>
      {value.map((item: string) => (
        <li key={item} className={styles.chip} data-tag={isTags ? "true" : undefined}>{isTags ? `#${item}` : item}</li>
      ))}
    </ul>
  );
}

/** 노트 하나를 Obsidian 처럼 속성, 본문, 백링크 순서로 보여 줍니다. */
export function NoteView({ branch, path, note, backlinks, resolve, onOpen }: NoteViewProps): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetNoteView(branch, path);
  const bodyRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (bodyRef.current !== null) {
      linkWikilinks(bodyRef.current, resolve);
    }
  }, [viewQuery.data, resolve]);

  function openLink(event: MouseEvent<HTMLElement>): void {
    const link: HTMLElement | null = (event.target as HTMLElement).closest("a[data-note]");
    if (link?.dataset.note !== undefined) {
      event.preventDefault();
      onOpen(link.dataset.note);
    }
  }

  const properties: [string, PropertyValue][] = Object.entries(note?.properties ?? {});
  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{noteNameOf(path)}</h3>
      <p className={styles.path}>{path}</p>
      {properties.length === 0
        ? null
        : (
          <section className={styles.properties} aria-label="속성">
            <h4>속성</h4>
            <dl>
              {properties.map(([name, value]: [string, PropertyValue]) => (
                <div key={name} className={styles.property}>
                  <dt>{name}</dt>
                  <dd><PropertyValueView name={name} value={value} /></dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      {viewQuery.isPending ? <QueryLoading /> : null}
      {viewQuery.isLoadingError ? <QueryErrorNotice error={viewQuery.error} /> : null}
      {viewQuery.data === undefined
        ? null
        // GitHub 이 마크다운을 그리며 스크립트와 이벤트 속성을 걸러 낸 HTML 이다
        : <section ref={bodyRef} className={styles.markdown} onClick={openLink} dangerouslySetInnerHTML={{ __html: viewQuery.data }} />}
      {note === undefined
        ? null
        : (
          <footer className={styles.footer}>
            <div className={styles.footerHead}>
              <h4 className={styles.footerTitle}>백링크 {backlinks.length}개</h4>
              <p className={styles.counts}>{note.words.toLocaleString("ko-KR")} 단어</p>
            </div>
            {backlinks.length === 0
              ? null
              : (
                <ul className={styles.backlinks} aria-label="이 노트를 링크한 노트">
                  {backlinks.map((backlink: BrainNote) => (
                    <li key={backlink.path}>
                      <button type="button" onClick={(): void => onOpen(backlink.path)}>{backlink.name}</button>
                    </li>
                  ))}
                </ul>
              )}
          </footer>
        )}
    </article>
  );
}
