import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { MouseEvent, JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { getFilesPath } from "@/config/paths";
import { getNoteName } from "@/features/brain/utils/note";
import { makeNoteHtml } from "@/features/brain/utils/note-html";
import { getFileView } from "@/lib/github/workspace";
import styles from "./note-view.module.css";
import type { BrainNote } from "@/features/brain/types/brain-note";
import type { PropertyValue } from "@/features/brain/types/property-value";

interface NoteViewProps {
  branch: string;
  path: string;
  notes: BrainNote[];
  backlinks: string[];
  onOpen: (path: string) => void;
}

export function NoteView({ branch, path, notes, backlinks, onOpen }: NoteViewProps): JSX.Element {
  const bodyQuery: UseQueryResult<string, Error> = useQuery({
    queryKey: ["brain-note", branch, path],
    queryFn: (): Promise<string> => getFileView(branch, path),
  });
  const name: string = getNoteName(path);
  const note: BrainNote | undefined = notes.find((item: BrainNote): boolean => item.path === path);
  const properties: [string, PropertyValue][] = Object.entries(note?.properties ?? {});

  function openLink(event: MouseEvent): void {
    const link: HTMLElement | null = (event.target as HTMLElement).closest<HTMLElement>("a[data-note]");
    if (link?.dataset.note !== undefined) {
      event.preventDefault();
      onOpen(link.dataset.note);
    }
  }

  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{name}</h3>
      <p className={styles.path}>
        {path}
        {" · "}
        <Link to={getFilesPath(null, { path })}>파일에서 고치기</Link>
      </p>
      {properties.length > 0 ? <Properties properties={properties} /> : <></>}
      {bodyQuery.isPending ? <QueryLoading /> : <></>}
      {bodyQuery.isLoadingError ? <QueryErrorNotice error={bodyQuery.error} /> : <></>}
      {bodyQuery.data !== undefined ? (
        <section
          className={styles.markdown}
          onClick={openLink}
          // GitHub 이 스크립트와 이벤트 속성을 걸러 낸 HTML 이라 그대로 넣어도 안전하다
          dangerouslySetInnerHTML={{
            __html: makeNoteHtml(bodyQuery.data, name, properties.length > 0, notes),
          }}
        />
      ) : (
        <></>
      )}
      {note !== undefined ? <Footer wordCount={note.wordCount} backlinks={backlinks} onOpen={onOpen} /> : <></>}
    </article>
  );
}

function Properties({ properties }: { properties: [string, PropertyValue][] }): JSX.Element {
  return (
    <section className={styles.properties} aria-label="속성">
      <h4>속성</h4>
      <dl>
        {properties.map(
          ([name, value]: [string, PropertyValue]): JSX.Element => (
            <div key={name} className={styles.property}>
              <dt>{name}</dt>
              <dd>{typeof value === "string" ? value : <Chips name={name} values={value} />}</dd>
            </div>
          ),
        )}
      </dl>
    </section>
  );
}

function Chips({ name, values }: { name: string; values: string[] }): JSX.Element {
  const isTags: boolean = name === "tags" || name === "tag";
  return (
    <ul className={styles.chips}>
      {values.map(
        (value: string): JSX.Element => (
          <li key={value} className={styles.chip} data-tag={isTags ? "true" : undefined}>
            {isTags ? `#${value}` : value}
          </li>
        ),
      )}
    </ul>
  );
}

function Footer({ wordCount, backlinks, onOpen }: { wordCount: number; backlinks: string[]; onOpen: (path: string) => void }): JSX.Element {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerHead}>
        <h4 className={styles.footerTitle}>이 노트를 가리키는 노트 {backlinks.length}개</h4>
        <p className={styles.counts}>{wordCount.toLocaleString("ko-KR")} 단어</p>
      </div>
      {backlinks.length > 0 ? (
        <ul className={styles.backlinks} aria-label="이 노트를 링크한 노트">
          {backlinks.map(
            (backlink: string): JSX.Element => (
              <li key={backlink}>
                <Button onClick={(): void => onOpen(backlink)}>{getNoteName(backlink)}</Button>
              </li>
            ),
          )}
        </ul>
      ) : (
        <></>
      )}
    </footer>
  );
}
