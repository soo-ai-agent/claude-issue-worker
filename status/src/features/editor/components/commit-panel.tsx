import { type Dispatch, type SetStateAction, useId, useRef, useState, type JSX, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CommitForm } from "@/features/editor/components/commit-panel/commit-form";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types/code-view";
import { getCodePath } from "@/features/editor/utils/code-path";
import type { CommitBlock } from "@/features/editor/utils/commit-block";
import { type Draft, type DraftSet, getConflictPaths, getDraftPaths, moveDraftsToBase, removeDrafts } from "@/features/editor/utils/drafts";
import { findFileEntry } from "@/features/editor/utils/file-list";
import type { TreeEntry } from "@/types/tree-entry";
import styles from "./commit-panel.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface CommitPanelProps {
  branch: string;
  issueNumber: number | null;
  codeRef: string;
  entries: TreeEntry[];
  drafts: DraftSet;
  setDrafts: Dispatch<SetStateAction<DraftSet>>;
  commitBlock: CommitBlock | null;
  selectedPath: string | null;
  onCommitted: (sha: string, uploaded: Record<string, Draft>) => void;
  onLastDraftRemoved: () => void;
}

export function CommitPanel({ branch, issueNumber, codeRef, entries, drafts, setDrafts, commitBlock, selectedPath, onCommitted, onLastDraftRemoved }: CommitPanelProps): JSX.Element {
  const address = useFileAddress();
  const [revertPath, setRevertPath] = useState<string | null>(null);
  const panelRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const titleId: string = useId();
  const draftPaths: string[] = getDraftPaths(drafts);
  const conflictPaths: string[] = getConflictPaths(drafts, entries);
  const deletedPaths: string[] = conflictPaths.filter((path: string): boolean => findFileEntry(entries, path) === null);
  const changedPaths: string[] = conflictPaths.filter((path: string): boolean => !deletedPaths.includes(path));
  const impactPath: string = selectedPath !== null && draftPaths.includes(selectedPath) ? selectedPath : draftPaths[0];

  // 확인 창이 떠 있으면 창 밖으로 포커스를 옮길 수 없어, 창이 닫힌 화면부터 그린다
  function changeDrafts(change: (set: DraftSet) => DraftSet): void {
    flushSync((): void => {
      setDrafts(change);
      setRevertPath(null);
    });
    if (panelRef.current === null) {
      onLastDraftRemoved();
    } else {
      panelRef.current.focus();
    }
  }

  function acceptNewCommit(): void {
    changeDrafts((set: DraftSet): DraftSet => moveDraftsToBase(set, entries, codeRef));
  }

  return (
    <section ref={panelRef} className={styles.panel} tabIndex={-1} aria-labelledby={titleId}>
      <h3 id={titleId}>
        <span>
          내가 고친 파일 <span className={baseStyles.data}>{draftPaths.length}</span>개
        </span>
        <span className={styles.unsaved}>아직 올리지 않음</span>
      </h3>
      <ul className={styles.files}>
        {draftPaths.map(
          (path: string): JSX.Element => (
            <li key={path}>
              <Link className={styles.file} to={getCodePath(address.branch, path, null)}>
                <code>{path}</code>
              </Link>
              {changedPaths.includes(path) ? <span className={styles.conflict}>그 사이 바뀜</span> : <></>}
              {deletedPaths.includes(path) ? <span className={styles.conflict}>그 사이 지워짐</span> : <></>}
              <Link className={styles.action} to={getCodePath(address.branch, path, null, CodeView.DIFF)}>
                바뀐 곳 보기
              </Link>
              <Button className={styles.action} onClick={(): void => setRevertPath(path)}>
                되돌리기<span className={baseStyles.srOnly}> — {path}</span>
              </Button>
            </li>
          ),
        )}
      </ul>
      <p className={styles.note}>
        <Link to={getCodePath(address.branch, impactPath, null, CodeView.IMPACT, true)}>고친 파일{draftPaths.length > 1 ? " 모두의 " : "의 "}영향 범위 보기</Link>
        {" · "}고친 내용은 올릴 때까지 이 브라우저에 남아요.
      </p>
      <NewCommitNotice changedPaths={changedPaths} deletedPaths={deletedPaths} base={drafts.base} codeRef={codeRef} onAccept={acceptNewCommit} />
      <CommitForm
        branch={branch}
        issueNumber={issueNumber}
        codeRef={codeRef}
        entries={entries}
        drafts={drafts}
        blockedReason={findBlockedReason(commitBlock, conflictPaths)}
        onCommitted={onCommitted}
      />
      {revertPath !== null ? (
        <ConfirmDialog
          title="이 파일에서 고친 내용을 버릴까요?"
          confirmLabel="버리기"
          isPending={false}
          onClose={(): void => setRevertPath(null)}
          onConfirm={(): void => changeDrafts((set: DraftSet): DraftSet => removeDrafts(set, [revertPath]))}
        >
          <p>
            <code className={baseStyles.data}>{revertPath}</code> 를 올라가 있는 코드로 되돌려요. 버린 내용은 되살릴 수 없어요.
          </p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </section>
  );
}

function findBlockedReason(commitBlock: CommitBlock | null, conflictPaths: readonly string[]): string | null {
  if (commitBlock !== null) {
    return commitBlock.reason;
  }
  if (conflictPaths.length > 0) {
    return "그 사이 바뀌거나 지워진 파일을 위에서 먼저 정해 주세요.";
  }
  return null;
}

interface NewCommitNoticeProps {
  changedPaths: string[];
  deletedPaths: string[];
  base: string;
  codeRef: string;
  onAccept: () => void;
}

function NewCommitNotice({ changedPaths, deletedPaths, base, codeRef, onAccept }: NewCommitNoticeProps): JSX.Element {
  if (deletedPaths.length > 0) {
    return (
      <div className={styles.warning} role="status">
        <p>
          <strong>그 사이 지워진 파일이 있어요.</strong> 다른 커밋이 이 파일을 지워서 내 수정을 올릴 수 없어요. 「되돌리기」로 내 수정을 버리면 나머지를 올릴 수 있어요.
        </p>
        <PathList paths={deletedPaths} />
      </div>
    );
  }
  if (changedPaths.length > 0) {
    return (
      <div className={styles.warning} role="status">
        <p>
          <strong>그 사이 바뀐 파일이 있어요.</strong> 내가 고치기 시작한 뒤에 다른 커밋이 이 파일을 고쳤어요. 이대로 올리면 그 커밋이 바꾼 내용이 내 것으로 덮여요. 「바뀐 곳 보기」에서 지워질 줄(−)을
          확인해 주세요.
        </p>
        <PathList paths={changedPaths} />
        <Button onClick={onAccept}>확인했어요, 내 수정으로 올릴게요</Button>
      </div>
    );
  }
  if (base !== codeRef) {
    return (
      <div className={styles.info} role="status">
        <p>
          고치기 시작한 뒤에 새 커밋이 올라왔어요(<code className={baseStyles.data}>{base.slice(0, 7)}</code> → <code className={baseStyles.data}>{codeRef.slice(0, 7)}</code>). 내가 고친 파일은 그
          커밋이 건드리지 않아서 그대로 올릴 수 있어요.
        </p>
        <Button onClick={onAccept}>알겠어요</Button>
      </div>
    );
  }
  return <></>;
}

function PathList({ paths }: { paths: string[] }): JSX.Element {
  return (
    <ul>
      {paths.map(
        (path: string): JSX.Element => (
          <li key={path}>
            <code className={baseStyles.data}>{path}</code>
          </li>
        ),
      )}
    </ul>
  );
}
