// 연 파일. 이름 줄과 보는 방식을 고르는 버튼 아래에 코드, 바뀐 곳, 영향 범위 가운데 하나를 보여 준다
import { useIsMutating, type UseQueryResult } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { COMMIT_MUTATION_KEY } from "@/features/editor/api/commit";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { FileText } from "@/features/editor/components/files/file-text";
import { ImpactPane } from "@/features/editor/components/files/impact-pane";
import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import type { CommitBlock } from "@/features/editor/utils/commit-block";
import {
  type Draft,
  type DraftSet,
  type FileSource,
  findEditBlock,
  getDraftPaths,
  updateDraft,
} from "@/features/editor/utils/drafts";
import { canShowFile } from "@/features/editor/utils/file-list";
import { getGitHubFileUrl } from "@/lib/github/contents";
import type { ChangedFile, IssueDetail, TreeEntry } from "@/types/shared";
import styles from "./files.module.css";

const VIEW_LABEL: Record<CodeView, string> = {
  [CodeView.CODE]: "코드",
  [CodeView.DIFF]: "바뀐 곳",
  [CodeView.IMPACT]: "영향 범위",
};

interface OpenFileProps {
  detail: IssueDetail | null;
  codeRef: string;
  path: string;
  // 파일 목록에 없는 경로면 null 이다
  entry: TreeEntry | null;
  sourceQuery: UseQueryResult<FileSource>;
  // 이 이슈에서 바뀐 파일들
  changes: ChangedFile[];
  knownPaths: Set<string>;
  drafts: DraftSet;
  setDrafts: Dispatch<SetStateAction<DraftSet>>;
  commitBlock: CommitBlock | null;
  showsHistory: boolean;
  onToggleHistory: () => void;
}

export function OpenFile({ path, entry, changes, ...props }: OpenFileProps) {
  const change = changes.find((item) => item.filename === path);
  return (
    <>
      <div className={styles.previewHead}>
        <h3 className={styles.path}>{path}</h3>
        {entry !== null && change !== undefined && (
          <span className={styles.changed}>이 이슈에서 바뀜</span>
        )}
        <a
          className={styles.external}
          href={getGitHubFileUrl(props.codeRef, path)}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub 에서 보기(새 탭)
        </a>
      </div>
      {entry === null ? (
        <div className={styles.blank}>
          <EmptyState
            compact
            title="이 파일을 찾지 못했어요."
            description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요."
          />
        </div>
      ) : (
        <FileContent entry={entry} change={change} {...props} />
      )}
    </>
  );
}

interface FileContentProps extends Omit<OpenFileProps, "path" | "entry" | "changes"> {
  entry: TreeEntry;
  change: ChangedFile | undefined;
}

function FileContent({
  detail,
  codeRef,
  entry,
  sourceQuery,
  change,
  knownPaths,
  drafts,
  setDrafts,
  commitBlock,
  showsHistory,
  onToggleHistory,
}: FileContentProps) {
  const address = useFileAddress();
  const isCommitting = useIsMutating({ mutationKey: COMMIT_MUTATION_KEY }) > 0;
  const { path } = entry;
  const canShow = canShowFile(entry);
  const draft: Draft | undefined = drafts.files[path];
  const canShowDiff = canShow && draft !== undefined;
  const view = address.view === CodeView.DIFF && !canShowDiff ? CodeView.CODE : address.view;
  const readOnlyReason = findReadOnlyReason();

  function findReadOnlyReason() {
    if (commitBlock !== null && commitBlock.isLasting) {
      return commitBlock.reason;
    }
    const editBlock = canShow ? findEditBlock(entry.mode, sourceQuery.data) : null;
    if (editBlock !== null) {
      return editBlock;
    }
    if (isCommitting) {
      return "커밋을 올리는 중이라 잠시 고칠 수 없어요.";
    }
    if (sourceQuery.isPlaceholderData) {
      return "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요.";
    }
    return null;
  }

  function edit(text: string, original: string) {
    if (readOnlyReason === null) {
      setDrafts((set) => updateDraft(set, path, text, original, entry.sha ?? "", codeRef));
    }
  }

  return (
    <>
      <div className={styles.views} role="group" aria-label="보는 방식">
        {Object.values(CodeView).map((option) => (
          <Button
            key={option}
            aria-pressed={view === option}
            disabled={option === CodeView.DIFF && !canShowDiff}
            onClick={() =>
              address.open(path, option, option === CodeView.IMPACT && address.isAllEdited)
            }
          >
            {VIEW_LABEL[option]}
          </Button>
        ))}
      </div>
      {view === CodeView.IMPACT && (
        <ImpactPane
          detail={detail}
          codeRef={codeRef}
          path={path}
          draftPaths={getDraftPaths(drafts)}
          knownPaths={knownPaths}
          canRunTester={commitBlock === null}
        />
      )}
      {view !== CodeView.IMPACT && !canShow && (
        <div className={styles.blank}>
          <CannotShow codeRef={codeRef} path={path} />
        </div>
      )}
      {view !== CodeView.IMPACT && canShow && (
        <FileText
          key={path}
          detail={detail}
          codeRef={codeRef}
          path={path}
          sourceQuery={sourceQuery}
          patch={change?.patch}
          view={view}
          draft={draft}
          readOnlyReason={readOnlyReason}
          onEdit={edit}
          showsHistory={showsHistory}
          onToggleHistory={onToggleHistory}
        />
      )}
    </>
  );
}
