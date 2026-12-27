import type { RefObject } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { OpenFileView } from "@/features/editor/components/files/open-file-view";
import { OpenTabs } from "@/features/editor/components/files/open-tabs";
import { ViewSwitch } from "@/features/editor/components/files/view-switch";
import type { ListFold } from "@/features/editor/hooks/use-list-fold";
import type { WorkbenchView } from "@/features/editor/hooks/use-workbench";
import type { FilesParts } from "@/features/editor/types/files-parts";
import { getGitHubFileUrl } from "@/lib/github/contents";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";

interface FilePreviewProps {
  sectionRef: RefObject<HTMLElement | null>;
  view: Extract<WorkbenchView, { status: "success" }>;
  detail: IssueDetail | null;
  fold: ListFold;
  parts: FilesParts;
}

export function FilePreview({ sectionRef, view, detail, fold, parts }: FilePreviewProps) {
  return (
    <section ref={sectionRef} className={styles.preview} tabIndex={-1} aria-label="파일 내용">
      <div className={styles.tabBar}>
        <Button
          className={styles.fold}
          aria-expanded={!fold.isFolded}
          aria-controls="files-list"
          onClick={fold.toggle}
        >
          <Icon name={fold.isFolded ? IconName.UNFOLD : IconName.FOLD} />
          {fold.isFolded ? "파일 목록 펴기" : "파일 목록 접기"}
        </Button>
        {view.tabs.length === 0 ? null : (
          <OpenTabs
            paths={view.tabs}
            selectedPath={view.selectedPath}
            editedPaths={view.lists.editedPaths}
            onSelect={view.select}
            onClose={view.close}
          />
        )}
      </div>
      {view.selectedPath === null ? (
        <div className={styles.blank}>
          <EmptyState
            compact
            title="파일 목록에서 파일을 골라 주세요."
            description={
              fold.isFolded ? (
                <span className={styles.foldHint}>
                  파일 목록은 위의 「파일 목록 펴기」로 펼 수 있어요.
                </span>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className={styles.previewHead}>
          <h3 className={styles.path}>{view.selectedPath}</h3>
          {view.lists.changedPaths.has(view.selectedPath) && (
            <span className={styles.changed}>이 이슈에서 바뀜</span>
          )}
          <a
            className={styles.external}
            href={getGitHubFileUrl(view.codeRef, view.selectedPath)}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub 에서 보기(새 탭)
          </a>
        </div>
      )}
      {view.openFile.kind === "file" && <ViewSwitch file={view.openFile} address={view.address} />}
      <OpenFileView view={view} detail={detail} parts={parts} />
    </section>
  );
}
