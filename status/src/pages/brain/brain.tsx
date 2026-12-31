import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState, type ChangeEvent, type JSX } from "react";
import { useSearchParams } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { BRAIN_FOLDER } from "@/config/engine";
import { getBrainFolder } from "@/features/brain/api/brain";
import { BrainGraphView } from "@/features/brain/components/brain-graph";
import { NoteView } from "@/features/brain/components/note-view";
import { buildGraph } from "@/features/brain/utils/graph";
import { getNoteName } from "@/features/brain/utils/note";
import { FileTreeView } from "@/features/editor/components/files/file-tree-view";
import { buildTree } from "@/features/editor/utils/file-tree";
import styles from "@/features/brain/components/brain-vault.module.css";
import type { BrainFolder } from "@/features/brain/types/brain-folder";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";

export function BrainRoute(): JSX.Element {
  return (
    <PageContainer>
      <BrainContent />
    </PageContainer>
  );
}

function BrainContent(): JSX.Element {
  const folderQuery: UseQueryResult<BrainFolder, Error> = useQuery({ queryKey: ["brain-vault"], queryFn: getBrainFolder });
  if (folderQuery.isPending) {
    return <QueryLoading />;
  }
  if (folderQuery.isLoadingError) {
    return <QueryErrorNotice error={folderQuery.error} />;
  }
  const folder: BrainFolder = folderQuery.data;
  return (
    <section>
      <PageHeader title="브레인" description="일꾼이 일을 마칠 때마다 남기는 작업 기록과 설계 결정 노트예요. 다음 일을 시작할 때 먼저 읽어요." />
      {folder.notePaths.length === 0 ? <NoNotes branch={folder.branch} /> : <Notes folder={folder} />}
    </section>
  );
}

function NoNotes({ branch }: { branch: string }): JSX.Element {
  return (
    <EmptyState
      title={`아직 ${branch} 브랜치에 ${BRAIN_FOLDER}/ 노트가 없어요.`}
      description={
        <>
          엔진의 <code>template/brain</code> 폴더를 작업 저장소 맨 위에 복사하면 시작할 수 있어요. 복사해 두면 일꾼이 작업 기록을 여기에 남겨요.
        </>
      }
      action={
        <a className={baseStyles.button} data-button="" href={`${ENGINE_REPOSITORY_URL}/tree/main/template/brain`} target="_blank" rel="noreferrer">
          복사할 폴더 보기(새 탭)
        </a>
      }
    />
  );
}

function Notes({ folder }: { folder: BrainFolder }): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const openPath: string | null = searchParams.get("note");
  const graph: BrainGraph = useMemo((): BrainGraph => buildGraph(folder.notes), [folder.notes]);
  const ghostCount: number = graph.nodes.filter((node: GraphNode): boolean => node.isGhost).length;

  function openNote(path: string): void {
    setSearchParams({ note: path });
  }

  function closeNote(): void {
    setSearchParams({});
  }

  return (
    <>
      <p className={styles.summary}>
        노트 <span className={baseStyles.data}>{folder.notePaths.length}</span>개 · 링크 <span className={baseStyles.data}>{graph.edges.length}</span>개
        {ghostCount > 0 ? (
          <>
            {" "}
            · 아직 없는 노트 <span className={baseStyles.data}>{ghostCount}</span>개
          </>
        ) : (
          <></>
        )}
      </p>
      {folder.notePaths.length > folder.notes.length ? (
        <p className={styles.warn}>
          <strong>주의</strong>노트가 {folder.notePaths.length}개라 앞의 {folder.notes.length}개만 읽어 그래프와 가리키는 노트에 넣었어요.
        </p>
      ) : (
        <></>
      )}
      <div className={styles.columns}>
        <NoteList folder={folder} openPath={openPath} onOpen={openNote} />
        <div className={styles.main}>
          {openPath === null ? (
            <BrainGraphView graph={graph} onOpen={openNote} />
          ) : (
            <OpenNote folder={folder} path={openPath} backlinks={graph.backlinks.get(openPath) ?? []} onOpen={openNote} onClose={closeNote} />
          )}
        </div>
      </div>
    </>
  );
}

interface NoteListProps {
  folder: BrainFolder;
  openPath: string | null;
  onOpen: (path: string) => void;
}

function NoteList({ folder, openPath, onOpen }: NoteListProps): JSX.Element {
  const [search, setSearch] = useState<string>("");
  const keyword: string = search.trim().toLowerCase();
  const foundPaths: string[] = folder.notePaths.filter((path: string): boolean => getNoteName(path).toLowerCase().includes(keyword));

  return (
    <nav className={styles.side} aria-label="노트">
      <input
        type="search"
        aria-label="노트 이름 찾기"
        placeholder="노트 이름 찾기"
        value={search}
        onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setSearch(event.target.value)}
      />
      {keyword === "" ? (
        <FileTreeView nodes={buildTree(folder.entries, BRAIN_FOLDER)} selectedPath={openPath} onSelect={onOpen} />
      ) : (
        <ul className={styles.found}>
          {foundPaths.length === 0 ? (
            <li>
              <EmptyState compact title="맞는 노트가 없어요." description="다른 낱말로 찾아보세요." />
            </li>
          ) : (
            <></>
          )}
          {foundPaths.map(
            (path: string): JSX.Element => (
              <li key={path}>
                <Button className={styles.foundItem} aria-current={path === openPath ? "true" : undefined} onClick={(): void => onOpen(path)}>
                  {getNoteName(path)}
                  <span className={styles.foundPath}>{path.slice(BRAIN_FOLDER.length + 1)}</span>
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
    </nav>
  );
}

interface OpenNoteProps {
  folder: BrainFolder;
  path: string;
  backlinks: string[];
  onOpen: (path: string) => void;
  onClose: () => void;
}

function OpenNote({ folder, path, backlinks, onOpen, onClose }: OpenNoteProps): JSX.Element {
  // 주소에 아무 경로나 적어 brain/ 밖의 파일을 읽지 못하게, 목록에 있는 노트만 연다
  const isInFolder: boolean = folder.notePaths.includes(path);
  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={onClose}>
          <span aria-hidden="true">← </span>그래프 보기
        </Button>
      </div>
      {isInFolder ? (
        <NoteView key={path} branch={folder.branch} path={path} notes={folder.notes} backlinks={backlinks} onOpen={onOpen} />
      ) : (
        <EmptyState title="노트를 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요." action={<Button onClick={onClose}>그래프 보기</Button>} />
      )}
    </>
  );
}
