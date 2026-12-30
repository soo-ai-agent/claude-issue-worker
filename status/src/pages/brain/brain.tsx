// 「브레인」 화면. 작업 저장소의 brain/ 폴더에 있는 노트를 읽어, 노트끼리 이어진 그래프와 노트 본문을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { BRAIN_FOLDER } from "@/config/engine";
import { fetchBrainFolder } from "@/features/brain/api/brain";
import { BrainGraphView } from "@/features/brain/components/brain-graph";
import { NoteView } from "@/features/brain/components/note-view";
import { buildGraph } from "@/features/brain/utils/graph";
import { getNoteName } from "@/features/brain/utils/note";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { buildTree } from "@/features/workspace/utils/file-tree";
import styles from "@/features/brain/components/brain-vault.module.css";
import type { BrainFolder } from "@/features/brain/types";

export function BrainRoute() {
  const folderQuery = useQuery({ queryKey: ["brain-vault"], queryFn: fetchBrainFolder });
  if (folderQuery.isPending) {
    return <QueryLoading />;
  }
  if (folderQuery.isLoadingError) {
    return <QueryErrorNotice error={folderQuery.error} />;
  }
  const folder = folderQuery.data;
  return (
    <section>
      <PageHeader
        title="브레인"
        description="일꾼이 일을 마칠 때마다 남기는 작업 기록과 설계 결정 노트예요. 다음 일을 시작할 때 먼저 읽어요."
      />
      {folder.notePaths.length === 0 ? (
        <NoNotes branch={folder.branch} />
      ) : (
        <Notes folder={folder} />
      )}
    </section>
  );
}

function NoNotes({ branch }: { branch: string }) {
  return (
    <EmptyState
      title={`아직 ${branch} 브랜치에 ${BRAIN_FOLDER}/ 노트가 없어요.`}
      description={
        <>
          엔진의 <code>template/brain</code> 폴더를 작업 저장소 맨 위에 복사하면 시작할 수 있어요.
          복사해 두면 일꾼이 작업 기록을 여기에 남겨요.
        </>
      }
      action={
        <a
          className="button"
          href={`${ENGINE_REPOSITORY_URL}/tree/main/template/brain`}
          target="_blank"
          rel="noreferrer"
        >
          복사할 폴더 보기(새 탭)
        </a>
      }
    />
  );
}

// 왼쪽에는 노트 목록을, 오른쪽에는 그래프나 연 노트를 그린다
function Notes({ folder }: { folder: BrainFolder }) {
  // 연 노트의 경로는 주소에 적는다. 예: /brain?note=brain/Main.md
  const [searchParams, setSearchParams] = useSearchParams();
  const openPath = searchParams.get("note");
  const graph = useMemo(() => buildGraph(folder.notes), [folder.notes]);
  const ghostCount = graph.nodes.filter((node) => node.isGhost).length;

  function openNote(path: string) {
    setSearchParams({ note: path });
  }

  function closeNote() {
    setSearchParams({});
  }

  return (
    <>
      <p className={styles.summary}>
        노트 <span className="data">{folder.notePaths.length}</span>개 · 링크{" "}
        <span className="data">{graph.edges.length}</span>개
        {ghostCount > 0 && (
          <>
            {" "}
            · 아직 없는 노트 <span className="data">{ghostCount}</span>개
          </>
        )}
      </p>
      {folder.notePaths.length > folder.notes.length && (
        <p className={styles.warn}>
          <strong>주의</strong>노트가 {folder.notePaths.length}개라 앞의 {folder.notes.length}개만
          읽어 그래프와 가리키는 노트에 넣었어요.
        </p>
      )}
      <div className={styles.columns}>
        <NoteList folder={folder} openPath={openPath} onOpen={openNote} />
        <div className={styles.main}>
          {openPath === null ? (
            <BrainGraphView graph={graph} onOpen={openNote} />
          ) : (
            <OpenNote
              folder={folder}
              path={openPath}
              backlinks={graph.backlinks.get(openPath) ?? []}
              onOpen={openNote}
              onClose={closeNote}
            />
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

// 평소에는 폴더 모양으로, 낱말을 적으면 이름이 맞는 노트만 보인다
function NoteList({ folder, openPath, onOpen }: NoteListProps) {
  const [search, setSearch] = useState("");
  const keyword = search.trim().toLowerCase();
  const foundPaths = folder.notePaths.filter((path) =>
    getNoteName(path).toLowerCase().includes(keyword),
  );

  return (
    <nav className={styles.side} aria-label="노트">
      <input
        type="search"
        aria-label="노트 이름 찾기"
        placeholder="노트 이름 찾기"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {keyword === "" ? (
        <FileTreeView
          nodes={buildTree(folder.entries, BRAIN_FOLDER)}
          selectedPath={openPath}
          onSelect={onOpen}
        />
      ) : (
        <ul className={styles.found}>
          {foundPaths.length === 0 && (
            <li>
              <EmptyState
                compact
                title="맞는 노트가 없어요."
                description="다른 낱말로 찾아보세요."
              />
            </li>
          )}
          {foundPaths.map((path) => (
            <li key={path}>
              <Button
                className={styles.foundItem}
                aria-current={path === openPath ? "true" : undefined}
                onClick={() => onOpen(path)}
              >
                {getNoteName(path)}
                <span className={styles.foundPath}>{path.slice(BRAIN_FOLDER.length + 1)}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

interface OpenNoteProps {
  folder: BrainFolder;
  path: string;
  // 이 노트를 가리키는 노트들의 경로
  backlinks: string[];
  onOpen: (path: string) => void;
  onClose: () => void;
}

function OpenNote({ folder, path, backlinks, onOpen, onClose }: OpenNoteProps) {
  // 주소에 아무 경로나 적어 brain/ 밖의 파일을 읽지 못하게, 목록에 있는 노트만 연다
  const isInFolder = folder.notePaths.includes(path);
  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={onClose}>
          <span aria-hidden="true">← </span>그래프 보기
        </Button>
      </div>
      {isInFolder ? (
        <NoteView
          key={path}
          branch={folder.branch}
          path={path}
          notes={folder.notes}
          backlinks={backlinks}
          onOpen={onOpen}
        />
      ) : (
        <EmptyState
          title="노트를 찾지 못했어요."
          description="지워졌거나 이름이 바뀌었을 수 있어요."
          action={<Button onClick={onClose}>그래프 보기</Button>}
        />
      )}
    </>
  );
}
