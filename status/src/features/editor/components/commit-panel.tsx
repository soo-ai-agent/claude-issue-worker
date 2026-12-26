import { type JSX, useId } from "react";
import { Link } from "react-router-dom";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CommitFormView } from "@/features/editor/components/commit-panel/commit-form-view";
import { DraftConflicts } from "@/features/editor/components/commit-panel/draft-conflicts";
import { DraftList } from "@/features/editor/components/commit-panel/draft-list";
import { type CommitPanelInput, type CommitPanelView, useCommitPanel } from "@/features/editor/hooks/use-commit-panel";
import styles from "./commit-panel.module.css";

interface CommitPanelProps extends CommitPanelInput {
  // 파일을 여는 주소. isDiff 가 true 면 「바뀐 곳」으로 연다
  readonly hrefOf: (path: string, isDiff: boolean) => string;
  // 고친 파일 모두의 영향 범위를 보는 주소
  readonly impactHref: string;
}

/**
 * 내가 고친 파일을 모아 커밋 하나로 올리는 칸입니다. 고친 파일이 있을 때만 보여요.
 *
 * 올릴 곳은 화면이 보여 주는 브랜치예요: 이슈의 작업 브랜치(claude/issue-N)이거나 기본 브랜치.
 * 기본 브랜치는 테스트와 리뷰 없이 바로 반영되므로 올리기 전에 한 번 더 확인받아요. 커밋 메시지는 이 저장소의 규칙(<type>:<제목>)에 맞게 종류를 고르게 해요.
 * 그 사이 다른 커밋이 올라왔으면 덮어쓰지 않고 알려요. 내 수정은 올라갈 때까지 브라우저에 남아요.
 */
export function CommitPanel({hrefOf, impactHref, ...input}: CommitPanelProps): JSX.Element {
  const view: CommitPanelView = useCommitPanel(input);
  const titleId: string = useId();
  return (
    <section ref={view.panelRef} className={styles.panel} tabIndex={-1} aria-labelledby={titleId}>
      <h3 id={titleId}>
        <span>내가 고친 파일 <span className="data">{view.paths.length}</span>개</span>
        <span className={styles.unsaved}>아직 올리지 않음</span>
      </h3>
      <DraftList paths={view.paths} conflicts={view.conflicts} hrefOf={hrefOf} onRevert={view.askRevert} />
      <p className={styles.note}>
        <Link to={impactHref}>고친 파일{view.paths.length > 1 ? " 모두의 " : "의 "}영향 범위 보기</Link>
        {" · "}고친 내용은 올릴 때까지 이 브라우저에 남아요.
      </p>
      <DraftConflicts conflicts={view.conflicts} isBaseMoved={view.isBaseMoved} base={input.drafts.base} codeRef={input.codeRef} onAccept={view.acceptBase} />
      <CommitFormView form={view.form} fileCount={view.paths.length} branch={input.branch} isDefault={input.issueNumber === null} />
      {view.isConfirming
        ? (
          <ConfirmDialog title="기본 코드에 바로 올릴까요?" confirmLabel="바로 올리기" isPending={false} onClose={view.cancelUpload} onConfirm={view.confirmUpload}>
            <p>
              고친 파일 <span className="data">{view.paths.length}</span>개를 기본 코드(<code className="data">{input.branch}</code>)에 올려요.
              테스트와 리뷰 없이 바로 반영되고, 올린 뒤에는 여기서 되돌릴 수 없어요.
            </p>
          </ConfirmDialog>
        )
        : <></>}
      {view.revertPath === null
        ? <></>
        : (
          <ConfirmDialog
            title="이 파일에서 고친 내용을 버릴까요?"
            confirmLabel="버리기"
            isPending={false}
            onClose={view.cancelRevert}
            onConfirm={(): void => view.revert(view.revertPath ?? "")}
          >
            <p><code className="data">{view.revertPath}</code> 를 올라가 있는 코드로 되돌려요. 버린 내용은 되살릴 수 없어요.</p>
          </ConfirmDialog>
        )}
    </section>
  );
}
