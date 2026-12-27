import type { MouseEvent } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { PropertyValueView } from "@/features/brain/components/property-value-view";
import { useNoteView } from "@/features/brain/hooks/use-note-view";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { PropertyValue } from "@/features/brain/types/property-value";
import { getNoteName } from "@/features/brain/utils/note";
import { type NoteHtmlClasses, makeNoteHtml } from "@/features/brain/utils/note-html";
import styles from "./note-view.module.css";

interface NoteViewProps {
  branch: string;
  path: string;
  note: BrainNote | null;
  backlinks: BrainNote[];
  findNotePath: (name: string) => string | null;
  onOpen: (path: string) => void;
}

const HTML_CLASSES: NoteHtmlClasses = {
  wikilink: styles.wikilink,
  ghost: styles.ghost,
  callout: styles.callout,
  calloutTitle: styles.calloutTitle,
};

function NoteProperties({ properties }: { properties: [string, PropertyValue][] }) {
  return (
    <section className={styles.properties} aria-label="속성">
      <h4>속성</h4>
      <dl>
        {properties.map(([name, value]) => (
          <div key={name} className={styles.property}>
            <dt>{name}</dt>
            <dd>
              <PropertyValueView name={name} value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function NoteFooter({
  wordCount,
  backlinks,
  onOpen,
}: {
  wordCount: number;
  backlinks: BrainNote[];
  onOpen: (path: string) => void;
}) {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerHead}>
        <h4 className={styles.footerTitle}>이 노트를 가리키는 노트 {backlinks.length}개</h4>
        <p className={styles.counts}>{wordCount.toLocaleString("ko-KR")} 단어</p>
      </div>
      {backlinks.length === 0 ? null : (
        <ul className={styles.backlinks} aria-label="이 노트를 링크한 노트">
          {backlinks.map((backlink) => (
            <li key={backlink.path}>
              <Button onClick={() => onOpen(backlink.path)}>{backlink.name}</Button>
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}

export function NoteView({ branch, path, note, backlinks, findNotePath, onOpen }: NoteViewProps) {
  const body = useNoteView(branch, path);
  const properties = Object.entries(note?.properties ?? {});
  const name = getNoteName(path);

  function openLink(event: MouseEvent<HTMLElement>) {
    const link = (event.target as HTMLElement).closest<HTMLElement>("a[data-note]");
    if (link?.dataset.note !== undefined) {
      event.preventDefault();
      onOpen(link.dataset.note);
    }
  }

  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{name}</h3>
      <p className={styles.path}>{path}</p>
      {properties.length === 0 ? null : <NoteProperties properties={properties} />}
      {body.status === "pending" && <QueryLoading />}
      {body.status === "error" && <QueryErrorNotice error={body.error} />}
      {body.status === "success" && (
        <section
          className={styles.markdown}
          onClick={openLink}
          // GitHub 이 스크립트와 이벤트 속성을 걸러 낸 HTML 이라 그대로 넣어도 안전하다
          dangerouslySetInnerHTML={{
            __html: makeNoteHtml(
              body.html,
              name,
              properties.length > 0,
              findNotePath,
              HTML_CLASSES,
            ),
          }}
        />
      )}
      {note === null ? null : (
        <NoteFooter wordCount={note.wordCount} backlinks={backlinks} onOpen={onOpen} />
      )}
    </article>
  );
}
