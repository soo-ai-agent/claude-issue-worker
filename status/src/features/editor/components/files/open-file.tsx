import { keepPreviousData, useIsMutating, useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { Dispatch, SetStateAction, JSX } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { COMMIT_MUTATION_KEY } from "@/features/editor/api/commit";
import { fileSourceOptions } from "@/features/editor/api/file-source";
import { CannotShow } from "@/features/editor/components/files/cannot-show";
import { FileText } from "@/features/editor/components/files/file-text";
import { ImpactPane } from "@/features/editor/components/files/impact-pane";
import { useFileAddress, type FileAddress } from "@/features/editor/hooks/use-file-address";
import { CodeView } from "@/features/editor/types";
import { BlockKind, type CommitBlock } from "@/features/editor/utils/commit-block";
import { type DraftSet, type FileSource, findDraft, findEditBlock, findEditBlockByMode, getDraftPaths, updateDraft, type Draft } from "@/features/editor/utils/drafts";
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
  entry: TreeEntry | null;
  changes: ChangedFile[];
  knownPaths: Set<string>;
  drafts: DraftSet;
  setDrafts: Dispatch<SetStateAction<DraftSet>>;
  commitBlock: CommitBlock;
  isHistoryShown: boolean;
  onToggleHistory: () => void;
}

export function OpenFile({ path, entry, changes, ...props }: OpenFileProps): JSX.Element {
  const change: ChangedFile | undefined = changes.find((item: ChangedFile): boolean => item.filename === path);
  return (
    <>
      <div className={styles.previewHead}>
        <h3 className={styles.path}>{path}</h3>
        {entry !== null && change !== undefined ? <span className={styles.changed}>이 이슈에서 바뀜</span> : <></>}
        <a className={styles.external} href={getGitHubFileUrl(props.codeRef, path)} target="_blank" rel="noopener noreferrer">
          GitHub 에서 보기(새 탭)
        </a>
      </div>
      {entry === null ? (
        <div className={styles.blank}>
          <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
        </div>
      ) : (
        <FileContent key={path} entry={entry} patch={change?.patch ?? ""} {...props} />
      )}
    </>
  );
}

interface FileContentProps extends Omit<OpenFileProps, "path" | "entry" | "changes"> {
  entry: TreeEntry;
  patch: string;
}

function FileContent({ detail, codeRef, entry, patch, knownPaths, drafts, setDrafts, commitBlock, isHistoryShown, onToggleHistory }: FileContentProps): JSX.Element {
  const address: FileAddress = useFileAddress();
  const isCommitting: boolean = useIsMutating({ mutationKey: COMMIT_MUTATION_KEY }) > 0;
  const { path }: TreeEntry = entry;
  const canShow: boolean = canShowFile(entry);
  const sourceQuery: UseQueryResult<FileSource, Error> = useQuery({ ...fileSourceOptions(codeRef, path), enabled: canShow, placeholderData: keepPreviousData });
  const draft: Draft | null = findDraft(drafts, path);
  const canShowDiff: boolean = canShow && draft !== null;
  const view: CodeView = address.view === CodeView.DIFF && !canShowDiff ? CodeView.CODE : address.view;
  const readOnlyReason: string = findReadOnlyReason();

  function findReadOnlyReason(): string {
    if (commitBlock.kind === BlockKind.LASTING) {
      return commitBlock.reason;
    }
    const editBlock: string = sourceQuery.data === undefined ? findEditBlockByMode(entry.mode) : findEditBlock(entry.mode, sourceQuery.data);
    if (editBlock !== "") {
      return editBlock;
    }
    if (isCommitting) {
      return "커밋을 올리는 중이라 잠시 고칠 수 없어요.";
    }
    if (sourceQuery.isPlaceholderData) {
      return "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요.";
    }
    return "";
  }

  function edit(text: string, original: string): void {
    if (readOnlyReason === "") {
      setDrafts((set: DraftSet): DraftSet => updateDraft(set, path, text, original, entry.sha, codeRef));
    }
  }

  return (
    <>
      <div className={styles.views} role="group" aria-label="보는 방식">
        {Object.values(CodeView).map(
          (option: CodeView): JSX.Element => (
            <Button
              key={option}
              aria-pressed={view === option}
              disabled={option === CodeView.DIFF && !canShowDiff}
              onClick={(): void => address.open(path, option, option === CodeView.IMPACT && address.isAllEdited)}
            >
              {VIEW_LABEL[option]}
            </Button>
          ),
        )}
      </div>
      {view === CodeView.IMPACT ? (
        <ImpactPane detail={detail} codeRef={codeRef} path={path} draftPaths={getDraftPaths(drafts)} knownPaths={knownPaths} canRunTester={commitBlock.kind === BlockKind.NONE} />
      ) : (
        <></>
      )}
      {view !== CodeView.IMPACT && !canShow ? (
        <div className={styles.blank}>
          <CannotShow codeRef={codeRef} path={path} />
        </div>
      ) : (
        <></>
      )}
      {view !== CodeView.IMPACT && canShow ? (
        <FileText
          detail={detail}
          codeRef={codeRef}
          path={path}
          sourceQuery={sourceQuery}
          patch={patch}
          view={view}
          draft={draft}
          readOnlyReason={readOnlyReason}
          onEdit={edit}
          isHistoryShown={isHistoryShown}
          onToggleHistory={onToggleHistory}
        />
      ) : (
        <></>
      )}
    </>
  );
}
