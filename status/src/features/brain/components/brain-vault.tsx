import type { JSX, ReactNode } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BRAIN_FOLDER } from "@/config/engine";
import { BrainGraphView } from "@/features/brain/components/brain-graph";
import { NoteNav } from "@/features/brain/components/note-nav";
import { NoteView } from "@/features/brain/components/note-view";
import { type BrainVaultView, useBrainVault } from "@/features/brain/hooks/use-brain-vault";
import type { NoteTreeSlot } from "@/features/brain/types/note-tree-slot";
import styles from "./brain-vault.module.css";

const DESCRIPTION: string = "노트와 노트 사이의 링크를 그래프로 봐요.";

/**
 * 「브레인」 화면의 본문입니다. 왼쪽에 노트 목록, 오른쪽에 그래프나 고른 노트를 그려요.
 *
 * @param renderTree - 노트의 폴더 나무를 그리는 함수. 나무 컴포넌트가 다른 기능의 것이라 화면이 넘겨요.
 */
export function BrainVault({renderTree}: { renderTree: (slot: NoteTreeSlot) => ReactNode }): JSX.Element {
  const view: BrainVaultView = useBrainVault();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.vault.noteCount === 0) {
    return (
      <section>
        <PageHeader title="브레인" description={DESCRIPTION}>{null}</PageHeader>
        <EmptyState
          title={`아직 ${view.vault.branch} 브랜치에 ${BRAIN_FOLDER}/ 노트가 없어요.`}
          description={<>엔진의 <code>template/brain</code> 폴더를 작업 저장소 맨 위에 복사하면 시작할 수 있어요.</>}
        />
      </section>
    );
  }
  return (
    <section>
      <PageHeader title="브레인" description={DESCRIPTION}>{null}</PageHeader>
      <p className={styles.summary}>
        노트 <span className="data">{view.vault.noteCount}</span>개 · 링크 <span className="data">{view.graph.edges.length}</span>개
        {view.ghostCount > 0 ? <> · 아직 없는 노트 <span className="data">{view.ghostCount}</span>개</> : <></>}
      </p>
      {view.vault.noteCount > view.vault.files.length
        ? <p className={styles.warn}><strong>주의</strong>노트가 {view.vault.noteCount}개라 앞의 {view.vault.files.length}개만 읽어 그래프와 가리키는 노트에 넣었어요.</p>
        : <></>}
      <div className={styles.columns}>
        <NoteNav notePaths={view.notePaths} selectedPath={view.selection.selectedPath} onOpen={view.selection.open}>
          {renderTree({ entries: view.vault.entries, selectedPath: view.selection.selectedPath, onSelect: view.selection.open })}
        </NoteNav>
        <div className={styles.main}>
          {view.openNote.kind === "graph"
            ? <></>
            : (
              <div className={styles.toolbar}>
                <Button onClick={view.selection.close}>
                  <span aria-hidden="true">← </span>그래프 보기
                </Button>
              </div>
            )}
          {view.openNote.kind === "graph" ? <BrainGraphView graph={view.graph} onOpen={view.selection.open} /> : <></>}
          {view.openNote.kind === "missing"
            ? (
              <EmptyState
                title="노트를 찾지 못했어요."
                description="지워졌거나 이름이 바뀌었을 수 있어요."
                action={<Button onClick={view.selection.close}>그래프 보기</Button>}
              />
            )
            : <></>}
          {view.openNote.kind === "note"
            ? (
              <NoteView
                // 다른 노트로 옮겨 가면 새로 그린다
                key={view.openNote.path}
                branch={view.vault.branch}
                path={view.openNote.path}
                note={view.openNote.note}
                backlinks={view.openNote.backlinks}
                resolve={view.resolve}
                onOpen={view.selection.open}
              />
            )
            : <></>}
        </div>
      </div>
    </section>
  );
}
