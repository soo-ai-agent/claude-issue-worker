import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { getNoteName } from "@/features/brain/utils/note";
import { makeNoteHtml } from "@/features/brain/utils/note-html";
import { getFileView } from "@/lib/github/workspace";
import styles from "./note-view.module.css";
import type { BrainNote, BrainSkill, PropertyValue } from "@/features/brain/types";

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
  const hasProperties: boolean = properties.length > 0;

  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{name}</h3>
      <p className={styles.path}>
        {path}
        {" · "}
        <Link to={`/files?path=${encodeURIComponent(path)}`}>파일에서 고치기</Link>
      </p>
      {hasProperties ? <Properties properties={properties} /> : <></>}
      {bodyQuery.isPending ? <QueryLoading /> : <></>}
      {bodyQuery.isLoadingError ? <QueryErrorNotice error={bodyQuery.error} /> : <></>}
      {bodyQuery.data !== undefined ? (
        <section
          className={styles.markdown}
          // GitHub 이 스크립트와 이벤트 속성을 걸러 낸 HTML 이라 그대로 넣어도 안전하다
          dangerouslySetInnerHTML={{
            __html: makeNoteHtml(bodyQuery.data, name, hasProperties, notes),
          }}
        />
      ) : (
        <></>
      )}
      {note !== undefined ? <Footer wordCount={note.wordCount} backlinks={backlinks} onOpen={onOpen} /> : <></>}
    </article>
  );
}

interface SkillViewProps {
  skill: BrainSkill;
  backlinks: string[];
  onOpen: (path: string) => void;
}

export function SkillView({ skill, backlinks, onOpen }: SkillViewProps): JSX.Element {
  return (
    <article className={styles.note}>
      <h3 className={styles.title}>{skill.note.name}</h3>
      <p className={styles.path}>
        {skill.location}
        {" · "}
        <Link to={skill.link}>스킬 고치러 가기</Link>
      </p>
      {skill.text === "" ? <p>이 스킬의 글을 읽지 못했어요.</p> : <MarkdownFile text={skill.text} />}
      <Footer wordCount={skill.note.wordCount} backlinks={backlinks} onOpen={onOpen} />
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
          <li key={value} className={styles.chip} data-tag={isTags}>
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
        <h4 className={styles.footerTitle}>여기를 가리키는 글 {backlinks.length}개</h4>
        <p className={styles.counts}>{wordCount.toLocaleString("ko-KR")} 단어</p>
      </div>
      {backlinks.length > 0 ? (
        <ul className={styles.backlinks} aria-label="여기를 가리키는 글">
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
