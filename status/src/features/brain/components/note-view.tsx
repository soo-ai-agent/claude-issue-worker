import type { JSX, MouseEvent } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { PropertyValueView } from "@/features/brain/components/property-value-view";
import { type NoteBodyView, useNoteView } from "@/features/brain/hooks/use-note-view";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { PropertyValue } from "@/features/brain/types/property-value";
import { noteNameOf } from "@/features/brain/utils/note";
import { type NoteHtmlClasses, noteHtmlOf } from "@/features/brain/utils/note-html";
import styles from "./note-view.module.css";

interface NoteViewProps {
  readonly branch: string;
  readonly path: string;
  // 읽기 한도를 넘어 앞머리와 링크를 읽지 않은 노트는 없다
  readonly note: BrainNote | null;
  readonly backlinks: readonly BrainNote[];
  readonly resolve: (name: string) => string | null;
  readonly onOpen: (path: string) => void;
}

const HTML_CLASSES: NoteHtmlClasses = { wikilink: styles.wikilink, ghost: styles.ghost, callout: styles.callout, calloutTitle: styles.calloutTitle };

/** 노트 하나를 Obsidian 처럼 속성, 본문, 백링크 순서로 보여 줍니다. */
export function NoteView({branch, path, note, backlinks, resolve, onOpen}: NoteViewProps): JSX.Element {
  const body: NoteBodyView = useNoteView(branch, path);
  const properties: [string, PropertyValue][] = Object.entries(note?.properties ?? {});

  // 본문은 GitHub 이 그려 준 HTML 이라 그 안의 링크는 React 가 그린 요소가 아니다. 누른 곳에서 가장 가까운 노트 링크를 찾아 앱 안에서 연다
  function openLink(event: MouseEvent<HTMLElement>): void {
    const link: HTMLElement | null = (event.target as HTMLElement).closest("a[data-note]");
    if (link?.dataset.note !== undefined) {
      event.preventDefault();
      onOpen(link.dataset.note);
    }
  }

  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{noteNameOf(path)}</h3>
      <p className={styles.path}>{path}</p>
      {properties.length === 0
        ? <></>
        : (
          <section className={styles.properties} aria-label="속성">
            <h4>속성</h4>
            <dl>
              {properties.map(([name, value]: [string, PropertyValue]): JSX.Element => (
                <div key={name} className={styles.property}>
                  <dt>{name}</dt>
                  <dd><PropertyValueView name={name} value={value} /></dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      {body.status === "pending" ? <QueryLoading /> : <></>}
      {body.status === "error" ? <QueryErrorNotice error={body.error} /> : <></>}
      {body.status === "success"
        // GitHub 이 마크다운을 그리며 스크립트와 이벤트 속성을 걸러 낸 HTML 이다. 받은 HTML 을 넣는 React 의 정식 방법이 dangerouslySetInnerHTML 이다.
        // 그린 뒤에 요소를 고치지 않고, 넣기 전에 글자를 다듬는다(noteHtmlOf)
        ? <section className={styles.markdown} onClick={openLink} dangerouslySetInnerHTML={{ __html: noteHtmlOf(body.html, noteNameOf(path), properties.length > 0, resolve, HTML_CLASSES) }} />
        : <></>}
      {note === null
        ? <></>
        : (
          <footer className={styles.footer}>
            <div className={styles.footerHead}>
              <h4 className={styles.footerTitle}>이 노트를 가리키는 노트 {backlinks.length}개</h4>
              <p className={styles.counts}>{note.words.toLocaleString("ko-KR")} 단어</p>
            </div>
            {backlinks.length === 0
              ? <></>
              : (
                <ul className={styles.backlinks} aria-label="이 노트를 링크한 노트">
                  {backlinks.map((backlink: BrainNote): JSX.Element => (
                    <li key={backlink.path}>
                      <Button onClick={(): void => onOpen(backlink.path)}>{backlink.name}</Button>
                    </li>
                  ))}
                </ul>
              )}
          </footer>
        )}
    </article>
  );
}
