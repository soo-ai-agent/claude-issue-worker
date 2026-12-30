// 노트 하나를 보여 준다. 위부터 이름, 속성, 본문, 이 노트를 가리키는 노트다
import { useQuery } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { getFilesPath } from "@/config/paths";
import { getNoteName } from "@/features/brain/utils/note";
import { makeNoteHtml } from "@/features/brain/utils/note-html";
import { fetchFileView } from "@/lib/github/workspace";
import styles from "./note-view.module.css";
import type { BrainNote, PropertyValue } from "@/features/brain/types";

interface NoteViewProps {
  branch: string;
  path: string;
  notes: BrainNote[];
  // 이 노트를 가리키는 노트들의 경로
  backlinks: string[];
  onOpen: (path: string) => void;
}

export function NoteView({ branch, path, notes, backlinks, onOpen }: NoteViewProps) {
  const bodyQuery = useQuery({
    queryKey: ["brain-note", branch, path],
    queryFn: () => fetchFileView(branch, path),
  });
  const name = getNoteName(path);
  // 노트가 너무 많아 앞의 몇백 개만 읽었으면 여기에 없을 수 있다. 그때는 본문만 보인다
  const note = notes.find((item) => item.path === path);
  const properties = Object.entries(note?.properties ?? {});

  function openLink(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest<HTMLElement>("a[data-note]");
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
        {/* 브레인은 기본 브랜치를 읽고, 「파일」도 브랜치를 적지 않으면 기본 브랜치를 연다 */}
        <Link to={getFilesPath(null, { path })}>파일에서 고치기</Link>
      </p>
      {properties.length > 0 && <Properties properties={properties} />}
      {bodyQuery.isPending && <QueryLoading />}
      {bodyQuery.isLoadingError && <QueryErrorNotice error={bodyQuery.error} />}
      {bodyQuery.data !== undefined && (
        <section
          className={styles.markdown}
          onClick={openLink}
          // GitHub 이 스크립트와 이벤트 속성을 걸러 낸 HTML 이라 그대로 넣어도 안전하다
          dangerouslySetInnerHTML={{
            __html: makeNoteHtml(bodyQuery.data, name, properties.length > 0, notes),
          }}
        />
      )}
      {note !== undefined && (
        <Footer wordCount={note.wordCount} backlinks={backlinks} onOpen={onOpen} />
      )}
    </article>
  );
}

function Properties({ properties }: { properties: [string, PropertyValue][] }) {
  return (
    <section className={styles.properties} aria-label="속성">
      <h4>속성</h4>
      <dl>
        {properties.map(([name, value]) => (
          <div key={name} className={styles.property}>
            <dt>{name}</dt>
            <dd>{typeof value === "string" ? value : <Chips name={name} values={value} />}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Chips({ name, values }: { name: string; values: string[] }) {
  const isTags = name === "tags" || name === "tag";
  return (
    <ul className={styles.chips}>
      {values.map((value) => (
        <li key={value} className={styles.chip} data-tag={isTags ? "true" : undefined}>
          {isTags ? `#${value}` : value}
        </li>
      ))}
    </ul>
  );
}

function Footer({
  wordCount,
  backlinks,
  onOpen,
}: {
  wordCount: number;
  backlinks: string[];
  onOpen: (path: string) => void;
}) {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerHead}>
        <h4 className={styles.footerTitle}>이 노트를 가리키는 노트 {backlinks.length}개</h4>
        <p className={styles.counts}>{wordCount.toLocaleString("ko-KR")} 단어</p>
      </div>
      {backlinks.length > 0 && (
        <ul className={styles.backlinks} aria-label="이 노트를 링크한 노트">
          {backlinks.map((backlink) => (
            <li key={backlink}>
              <Button onClick={() => onOpen(backlink)}>{getNoteName(backlink)}</Button>
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}
