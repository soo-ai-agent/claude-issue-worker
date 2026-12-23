import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { MAX_NOTES } from "@/api/brain";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { BRAIN_FOLDER } from "@/config/engine";
import { BrainGraphView } from "@/features/brain/components/brain-graph";
import { NoteView } from "@/features/brain/components/note-view";
import { useGetVault } from "@/features/brain/hooks/use-get-vault";
import type { BrainEntry, BrainGraph, BrainNote, BrainVault, GraphNode } from "@/features/brain/types/brain";
import { noteNameOf, parseNote } from "@/features/brain/utils/note";
import { buildGraph, createResolver } from "@/features/brain/utils/vault";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { buildTree } from "@/features/workspace/utils/file-tree";
import styles from "@styles/app/routes/brain.module.css";

const DESCRIPTION: string = "작업 저장소 brain/ 폴더의 노트와, 노트끼리 서로 가리키는 링크를 그래프로 봐요. 노트를 누르면 본문과 이 노트를 가리키는 노트(백링크)가 보여요.";

export function BrainRoute(): JSX.Element {
  const vaultQuery: UseQueryResult<BrainVault, Error> = useGetVault();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState<string>("");
  const notes: BrainNote[] = useMemo(() => (vaultQuery.data?.files ?? []).map(parseNote), [vaultQuery.data]);
  const graph: BrainGraph = useMemo(() => buildGraph(notes), [notes]);
  const resolve: (name: string) => string | null = useMemo(() => createResolver(notes), [notes]);

  if (vaultQuery.isPending) {
    return <QueryLoading />;
  }
  if (vaultQuery.isLoadingError) {
    return <QueryErrorNotice error={vaultQuery.error} />;
  }
  const vault: BrainVault = vaultQuery.data;
  if (vault.noteCount === 0) {
    return (
      <section>
        <PageHeader title="브레인" description={DESCRIPTION}>{null}</PageHeader>
        <EmptyState
          title={`아직 ${vault.branch} 브랜치에 ${BRAIN_FOLDER}/ 노트가 없어요.`}
          description={(
            <>
              엔진의 <code>template/brain</code> 폴더를 작업 저장소 맨 위에 복사하면 허브 노트 <code>Main.md</code> 와 ADR, 개발일지 틀이 생겨요.
              같은 폴더를 Obsidian 보관함으로 열어도 돼요.
            </>
          )}
        />
      </section>
    );
  }

  const ghostCount: number = graph.nodes.filter((node: GraphNode) => node.isGhost).length;
  const selectedPath: string | null = searchParams.get("note");
  const notePaths: string[] = vault.entries
    .filter((entry: BrainEntry) => entry.type === "blob")
    .map((entry: BrainEntry) => entry.path);
  const keyword: string = search.trim().toLowerCase();
  const found: string[] = notePaths.filter((path: string) => noteNameOf(path).toLowerCase().includes(keyword));

  function open(path: string): void {
    setSearchParams({ note: path });
  }

  function renderMain(): JSX.Element {
    if (selectedPath === null) {
      return <BrainGraphView graph={graph} onOpen={open} />;
    }
    // 주소에 아무 경로나 넣어 brain/ 밖의 파일을 읽지 않게 목록에 있는 노트만 연다
    if (!notePaths.includes(selectedPath)) {
      return (
        <EmptyState
          title="노트를 찾지 못했어요."
          description="지워졌거나 이름이 바뀌었을 수 있어요. 왼쪽 목록이나 그래프에서 다시 골라 주세요."
          action={<button type="button" onClick={(): void => setSearchParams({})}>그래프 보기</button>}
        />
      );
    }
    const note: BrainNote | undefined = notes.find((item: BrainNote) => item.path === selectedPath);
    const backlinks: BrainNote[] = (graph.backlinks.get(selectedPath) ?? []).flatMap(
      (path: string): BrainNote[] => notes.filter((item: BrainNote) => item.path === path),
    );
    return (
      <NoteView
        key={selectedPath}
        branch={vault.branch}
        path={selectedPath}
        note={note}
        backlinks={backlinks}
        resolve={resolve}
        onOpen={open}
      />
    );
  }

  return (
    <section>
      <PageHeader title="브레인" description={DESCRIPTION}>{null}</PageHeader>
      <p className={styles.summary}>
        <span className="data">{vault.branch}</span> 브랜치 · 노트 <span className="data">{vault.noteCount}</span>개 · 링크 <span className="data">{graph.edges.length}</span>개
        {ghostCount > 0 ? <> · 아직 없는 노트 <span className="data">{ghostCount}</span>개를 가리키는 링크가 있어요</> : null}
      </p>
      {vault.noteCount > vault.files.length
        ? <p className={styles.warn}><strong>주의</strong>노트가 {vault.noteCount}개라 앞의 {MAX_NOTES}개만 읽어 그래프와 백링크에 넣었어요.</p>
        : null}
      <div className={styles.columns}>
        <nav className={styles.side} aria-label="노트">
          <input
            type="search"
            aria-label="노트 이름 찾기"
            placeholder="노트 이름 찾기"
            value={search}
            onChange={(event): void => setSearch(event.target.value)}
          />
          {keyword === ""
            ? <FileTreeView nodes={buildTree(vault.entries, BRAIN_FOLDER)} selectedPath={selectedPath} onSelect={open} />
            : (
              <ul className={styles.found}>
                {found.length === 0
                  ? <li><EmptyState compact title="맞는 노트가 없어요." description="다른 낱말로 찾아보세요." /></li>
                  : null}
                {found.map((path: string) => (
                  <li key={path}>
                    <button
                      type="button"
                      className={styles.foundItem}
                      aria-current={path === selectedPath ? "true" : undefined}
                      onClick={(): void => open(path)}
                    >
                      {noteNameOf(path)}
                      <span className={styles.foundPath}>{path.slice(BRAIN_FOLDER.length + 1)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </nav>
        <div className={styles.main}>
          {selectedPath === null
            ? null
            : (
              <div className={styles.toolbar}>
                <button type="button" onClick={(): void => setSearchParams({})}>
                  <span aria-hidden="true">← </span>그래프 보기
                </button>
              </div>
            )}
          {renderMain()}
        </div>
      </div>
    </section>
  );
}
