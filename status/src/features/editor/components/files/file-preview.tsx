import type { JSX, RefObject } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { FileText } from "@/features/editor/components/files/file-text";
import { ImpactPane } from "@/features/editor/components/files/impact-pane";
import { OpenTabs } from "@/features/editor/components/files/open-tabs";
import { ViewSwitch } from "@/features/editor/components/files/view-switch";
import type { ListFold } from "@/features/editor/hooks/use-list-fold";
import type { WorkbenchView } from "@/features/editor/hooks/use-workbench";
import { CodeView } from "@/features/editor/types/code-view";
import type { FilesParts } from "@/features/editor/types/files-parts";
import { githubFileUrl } from "@/lib/github/contents";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";

interface FilePreviewProps {
  // 커밋 칸이 사라져 갈 곳을 잃은 키보드 포커스를 이 칸으로 데려온다
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly view: Extract<WorkbenchView, { readonly status: "success" }>;
  readonly detail: IssueDetail | null;
  readonly fold: ListFold;
  readonly parts: FilesParts;
}

/** 오른쪽의 파일 칸입니다. 위에 열어 둔 파일의 탭, 아래에 고른 파일을 그려요. */
export function FilePreview({sectionRef, view, detail, fold, parts}: FilePreviewProps): JSX.Element {
  return (
    <section ref={sectionRef} className={styles.preview} tabIndex={-1} aria-label="파일 내용">
      <div className={styles.tabBar}>
        {/* 목록을 접어도 이 버튼은 편집 칸 안에 남아 다시 펼 수 있고, 키보드 포커스도 그대로다 */}
        <Button className={styles.fold} aria-expanded={!fold.isFolded} aria-controls="files-list" onClick={fold.toggle}>
          <Icon name={fold.isFolded ? IconName.UNFOLD : IconName.FOLD} />
          {fold.isFolded ? "파일 목록 펴기" : "파일 목록 접기"}
        </Button>
        {view.tabs.length === 0
          ? <></>
          : <OpenTabs paths={view.tabs} selectedPath={view.selectedPath} editedPaths={view.lists.editedPaths} onSelect={view.select} onClose={view.close} />}
      </div>
      {view.selectedPath === null
        ? (
          <div className={styles.blank}>
            <EmptyState
              compact
              title="파일 목록에서 파일을 골라 주세요."
              // 접어 둔 목록은 화면에 없으니 펴는 곳을 알려 준다. 좁은 화면은 목록을 접지 않아 CSS 가 이 말을 숨긴다
              description={fold.isFolded ? <span className={styles.foldHint}>파일 목록은 위의 「파일 목록 펴기」로 펼 수 있어요.</span> : undefined}
            />
          </div>
        )
        : (
          <div className={styles.previewHead}>
            <h3 className={styles.path}>{view.selectedPath}</h3>
            {view.lists.changedPaths.has(view.selectedPath) ? <span className={styles.changed}>이 이슈에서 바뀜</span> : <></>}
            <a className={styles.external} href={githubFileUrl(view.codeRef, view.selectedPath)} target="_blank" rel="noopener noreferrer">
              GitHub 에서 보기(새 탭)
            </a>
          </div>
        )}
      {view.openFile.kind === "missing"
        ? (
          <div className={styles.blank}>
            <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
          </div>
        )
        : <></>}
      {view.openFile.kind === "file" ? <ViewSwitch file={view.openFile} address={view.address} /> : <></>}
      {view.openFile.kind === "file" && view.openFile.view === CodeView.IMPACT
        ? <ImpactPane view={view} path={view.openFile.entry.path} detail={detail} renderImpact={parts.renderImpact} />
        : <></>}
      {view.openFile.kind === "file" && view.openFile.view !== CodeView.IMPACT && !view.openFile.canShow
        ? <div className={styles.blank}><CannotShow codeRef={view.codeRef} path={view.openFile.entry.path} /></div>
        : <></>}
      {view.openFile.kind === "file" && view.openFile.view !== CodeView.IMPACT && view.openFile.canShow
        ? (
          <FileText
            // 파일을 바꾸면 적던 요청 글과 편집 칸의 되돌리기 기록을 비운다
            key={view.openFile.entry.path}
            detail={detail}
            codeRef={view.codeRef}
            path={view.openFile.entry.path}
            sourceQuery={view.openFile.sourceQuery}
            change={view.openFile.change}
            range={view.address.range}
            jumpKey={view.address.jumpKey}
            view={view.openFile.view}
            draft={view.openFile.draft}
            onEdit={view.edit}
            readOnlyReason={view.openFile.readOnlyReason}
            showsHistory={view.showsHistory}
            onToggleHistory={view.toggleHistory}
            renderRequestForm={parts.renderRequestForm}
          />
        )
        : <></>}
    </section>
  );
}
