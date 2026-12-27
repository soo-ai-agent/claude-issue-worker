import { useId } from "react";
import { Link } from "react-router-dom";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CommitFormView } from "@/features/editor/components/commit-panel/commit-form-view";
import { DraftConflicts } from "@/features/editor/components/commit-panel/draft-conflicts";
import { DraftList } from "@/features/editor/components/commit-panel/draft-list";
import { type CommitPanelInput, useCommitPanel } from "@/features/editor/hooks/use-commit-panel";
import styles from "./commit-panel.module.css";

interface CommitPanelProps extends CommitPanelInput {
  getHref: (path: string, isDiff: boolean) => string;
  impactHref: string;
}

export function CommitPanel({ getHref, impactHref, ...input }: CommitPanelProps) {
  const view = useCommitPanel(input);
  const titleId = useId();
  return (
    <section ref={view.panelRef} className={styles.panel} tabIndex={-1} aria-labelledby={titleId}>
      <h3 id={titleId}>
        <span>
          내가 고친 파일 <span className="data">{view.paths.length}</span>개
        </span>
        <span className={styles.unsaved}>아직 올리지 않음</span>
      </h3>
      <DraftList
        paths={view.paths}
        conflicts={view.conflicts}
        getHref={getHref}
        onRevert={view.askRevert}
      />
      <p className={styles.note}>
        <Link to={impactHref}>
          고친 파일{view.paths.length > 1 ? " 모두의 " : "의 "}영향 범위 보기
        </Link>
        {" · "}고친 내용은 올릴 때까지 이 브라우저에 남아요.
      </p>
      <DraftConflicts
        conflicts={view.conflicts}
        isBaseMoved={view.isBaseMoved}
        base={input.drafts.base}
        codeRef={input.codeRef}
        onAccept={view.acceptBase}
      />
      <CommitFormView
        form={view.form}
        fileCount={view.paths.length}
        branch={input.branch}
        isDefault={input.issueNumber === null}
      />
      {view.isConfirmingUpload && (
        <ConfirmDialog
          title="기본 코드에 바로 올릴까요?"
          confirmLabel="바로 올리기"
          isPending={false}
          onClose={view.cancelUpload}
          onConfirm={view.confirmUpload}
        >
          <p>
            고친 파일 <span className="data">{view.paths.length}</span>개를 기본 코드(
            <code className="data">{input.branch}</code>)에 올려요. 테스트와 리뷰 없이 바로
            반영되고, 올린 뒤에는 여기서 되돌릴 수 없어요.
          </p>
        </ConfirmDialog>
      )}
      {view.revertPath === null ? null : (
        <ConfirmDialog
          title="이 파일에서 고친 내용을 버릴까요?"
          confirmLabel="버리기"
          isPending={false}
          onClose={view.cancelRevert}
          onConfirm={() => view.revert(view.revertPath ?? "")}
        >
          <p>
            <code className="data">{view.revertPath}</code> 를 올라가 있는 코드로 되돌려요. 버린
            내용은 되살릴 수 없어요.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
