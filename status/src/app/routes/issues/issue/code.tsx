import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useOutletContext, useSearchParams } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { CHANGED_FILES_MAX } from "@/api/issue";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { REPOSITORY, issuePath } from "@/config/dashboard";
import { unreviewedHeadOf } from "@/features/dashboard/utils/merge-block";
import { CodeRequestGuide, SelectableCode } from "@/features/dashboard/components/selectable-code";
import { codeRefOfIssue, useGetCodeTree, useGetIssueChangedFiles } from "@/features/dashboard/hooks/use-get-issue-code";
import {
  addedLinesOfPatch, codeRequestsOf, type LineRange, onlyChangedEntries, parseRangeParam, rangeLabel, rangeParam, rowsOfText,
  type SentCodeRequest,
} from "@/features/dashboard/utils/code-request";
import { CodeEditor } from "@/features/editor/components/code-editor";
import { CommitPanel, UncheckedNotice } from "@/features/editor/components/commit-panel";
import { DraftDiff } from "@/features/editor/components/draft-diff";
import { RunChecks } from "@/features/editor/components/run-checks";
import { useGetBranchHead, useGetFileSource, useIsCommitting } from "@/features/editor/hooks/use-commit-files";
import { type Drafts, useDrafts } from "@/features/editor/hooks/use-drafts";
import { type CommitBlock, commitBlockOf, isUnchecked } from "@/features/editor/utils/commit-block";
import { conflictsOf, type Draft, type DraftSet, editBlockOfMode, type FileSource, indentOf, toEditorText, withDraft } from "@/features/editor/utils/drafts";
import { FileImpact } from "@/features/impact/components/file-impact";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import type { ChangedFile, TreeEntry } from "@/features/workspace/types/workspace";
import { buildTree, isBinaryPath } from "@/features/workspace/utils/file-tree";
import type { IssueDetail } from "@/types/dashboard";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/issues/issue/code.module.css";

// 이보다 큰 파일은 화면이 버벅여서 그리지 않고 GitHub 으로 보낸다
const FILE_MAX_BYTES: number = 1_000_000;
const FILE_MAX_LINES: number = 5000;

/** 고른 파일을 보는 방식입니다. 주소의 view 값이에요. */
enum CodeView {
  READ = "read",
  EDIT = "edit",
  DIFF = "diff",
  IMPACT = "impact",
}

const VIEW_LABEL: Record<CodeView, string> = {
  [CodeView.READ]: "코드 보기",
  [CodeView.EDIT]: "고치기",
  [CodeView.DIFF]: "바뀐 곳",
  [CodeView.IMPACT]: "영향 범위",
};

function parseView(value: string | null): CodeView {
  return Object.values(CodeView).find((view: CodeView) => view === value) ?? CodeView.READ;
}

// 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싼다
function githubUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${ref}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function codePath(issueNumber: number, path: string, range: LineRange | null, view: CodeView = CodeView.READ, isAll: boolean = false): string {
  const lines: string = range === null ? "" : `&lines=${rangeParam(range)}`;
  const mode: string = view === CodeView.READ ? "" : `&view=${view}`;
  return issuePath(issueNumber, `code?path=${encodeURIComponent(path)}${lines}${mode}${isAll ? "&scope=all" : ""}`);
}
/** 이 이슈에 남긴 코드 수정 요청입니다. 코멘트에서 읽은 글이라 글로만 그려요. 누르면 그 파일과 줄로 가요. */
function SentRequests({ issueNumber, requests }: { issueNumber: number; requests: readonly SentCodeRequest[] }): JSX.Element | null {
  if (requests.length === 0) {
    return null;
  }
  return (
    <section className={styles.requests} aria-labelledby="sent-requests-title">
      <h3 id="sent-requests-title">보낸 수정 요청 <span className="data">{requests.length}</span>개</h3>
      <ul>
        {requests.map((request: SentCodeRequest) => (
          <li key={request.url}>
            {/* jump 는 주소가 지금과 같아도 그 줄로 화면을 옮기라는 표시다 */}
            <Link className={styles.request} to={codePath(issueNumber, request.path, request.range)} state={{ jump: true }}>
              <span className={styles.where}>
                <code className="data">{request.path}</code> <span className="data">{rangeLabel(request.range)}</span>
              </span>
              <span className={`${styles.what} data`}>{request.text}</span>
              <span className={styles.state} data-started={request.hasStartAfter ? "" : undefined}>
                {request.hasStartAfter ? "이 뒤에 Claude 가 다시 시작했어요" : "Claude 가 아직 다시 시작하지 않았어요"}
              </span>
              <time className="data" dateTime={request.createdAt} title={fullTimeText(request.createdAt)}>
                {shortTimeText(request.createdAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CannotShow({ url }: { url: string }): JSX.Element {
  return (
    <EmptyState
      compact
      title="여기서는 이 파일을 보여 줄 수 없어요."
      description={<>그림처럼 글이 아니거나 너무 큰 파일이에요. 여기서 고칠 수도 없어요. <a href={url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a></>}
    />
  );
}

interface FileTextProps {
  readonly detail: IssueDetail;
  // 파일을 읽는 기준. 커밋 번호이거나 HEAD(기본 브랜치)
  readonly codeRef: string;
  readonly path: string;
  // 파일의 원문. 여기서 고쳐도 되는 파일인지도 함께 온다
  readonly sourceQuery: UseQueryResult<FileSource, Error>;
  // 이 이슈에서 바뀐 파일이면 그 변경
  readonly change: ChangedFile | undefined;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
  readonly jumpKey: string | undefined;
  // 코드 보기, 고치기, 바뀐 곳 가운데 하나
  readonly view: CodeView;
  // 아직 올리지 않은 내 수정. 없으면 undefined
  readonly draft: Draft | undefined;
  readonly onEdit: (text: string, original: string) => void;
  // 커밋을 올리는 중이라 편집 칸을 잠글지
  readonly isLocked: boolean;
}

/** 파일의 글을 읽어 보는 방식에 맞게 그립니다: 줄을 골라 요청하는 코드, 편집 칸, 원본과 내 수정의 차이. */
function FileText({ detail, codeRef, path, sourceQuery: viewQuery, change, range, onRangeChange, jumpKey, view, draft, onEdit, isLocked }: FileTextProps): JSX.Element {
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return viewQuery.error instanceof ApiError && viewQuery.error.status === 404
      ? <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
      : <QueryErrorNotice error={viewQuery.error} />;
  }
  const text: string = viewQuery.data.text;
  const addedLines: Set<number> = addedLinesOfPatch(change?.patch);
  const rows = rowsOfText(text, addedLines);
  // NUL 글자가 있으면 글이 아닌 파일이다. 보여 줄 수 없는 파일은 고칠 수도 없다
  if (rows.length > FILE_MAX_LINES || text.includes("\0")) {
    return <CannotShow url={githubUrl(codeRef, path)} />;
  }
  const original: string = toEditorText(text);
  if (view === CodeView.EDIT) {
    return (
      <CodeEditor
        label={`${path} 고치기`}
        value={draft?.text ?? original}
        indent={indentOf(text)}
        onChange={(value: string): void => onEdit(value, text)}
        isLocked={isLocked}
      />
    );
  }
  if (view === CodeView.DIFF) {
    return <DraftDiff path={path} original={original} draft={draft?.text ?? original} />;
  }
  if (text === "") {
    return <EmptyState compact title="빈 파일이에요." description="아직 아무 내용도 없어요." />;
  }
  return (
    <>
      <p className={styles.howTo}>
        {draft === undefined ? null : <><strong>아래는 올라가 있는 코드예요.</strong> 아직 올리지 않은 내 수정은 「고치기」와 「바뀐 곳」에서 보여요.{" "}</>}
        <CodeRequestGuide issue={detail.issue} />
        {addedLines.size === 0 ? null : <> 왼쪽에 <span className={styles.legend}>초록 줄</span>이 그어진 줄은 이 이슈에서 더하거나 고친 줄이에요.</>}
      </p>
      <SelectableCode
        detail={detail}
        path={path}
        base={codeRef === "HEAD" ? "기본 브랜치" : codeRef.slice(0, 7)}
        rows={rows}
        label={`${path} 내용`}
        range={range}
        onRangeChange={onRangeChange}
        addedLabel="이 이슈에서 바뀐 줄"
        jumpKey={jumpKey}
      />
    </>
  );
}

const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

interface OpenTabsProps {
  readonly paths: readonly string[];
  readonly selectedPath: string | null;
  readonly editedPaths: ReadonlySet<string>;
  readonly onSelect: (path: string) => void;
  readonly onClose: (path: string) => void;
}

/** 열어 둔 파일의 탭입니다. 고치는 중인 파일은 글자로 표시하고, 올리거나 되돌리기 전에는 닫을 수 없어요. */
function OpenTabs({ paths, selectedPath, editedPaths, onSelect, onClose }: OpenTabsProps): JSX.Element {
  return (
    <nav className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {paths.map((path: string) => (
          <li key={path} data-current={path === selectedPath ? "" : undefined}>
            <button type="button" className={styles.tab} title={path} aria-current={path === selectedPath ? "true" : undefined} onClick={(): void => onSelect(path)}>
              <span className="data">{baseName(path)}</span>
              {editedPaths.has(path) ? <span className={styles.editing}>고치는 중</span> : null}
            </button>
            {editedPaths.has(path) || paths.length === 1
              ? null
              : <button type="button" className={styles.close} aria-label={`${path} 탭 닫기`} onClick={(): void => onClose(path)}>×</button>}
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface WaysProps {
  // 직접 고칠 수 없는 까닭. 고칠 수 있으면 null
  readonly editBlock: string | null;
}

// 고치는 두 길의 차이를 한 번만 알린다
function Ways({ editBlock }: WaysProps): JSX.Element {
  return (
    <dl className={styles.ways}>
      <div>
        <dt>Claude 에게 시키기</dt>
        <dd>「코드 보기」에서 줄 번호를 눌러 고쳐 달라고 요청해요. Claude 가 고치고, 테스트와 리뷰를 다시 거쳐요.</dd>
      </div>
      <div>
        <dt>직접 고치기</dt>
        <dd>
          「고치기」에서 내가 글을 고치고 커밋으로 올려요. 곧바로 이 이슈의 작업 브랜치에 들어가지만, 테스트와 리뷰는 자동으로 다시 돌지 않아요.
          {editBlock === null ? null : <span className={styles.cannot}> 지금은 할 수 없어요: {editBlock}</span>}
        </dd>
      </div>
    </dl>
  );
}

const EMPTY_ENTRIES: readonly TreeEntry[] = [];
const EMPTY_CHANGES: readonly ChangedFile[] = [];

function Workbench({ detail }: { detail: IssueDetail }): JSX.Element {
  const issueNumber: number = detail.issue.number;
  const [searchParams, setSearchParams] = useSearchParams();
  const [showsAll, setShowsAll] = useState<boolean>(false);
  // 이번에 연 파일. 고치는 중인 파일은 여기에 없어도 탭으로 보인다
  const [openPaths, setOpenPaths] = useState<readonly string[]>([]);
  // 방금 올린 커밋. 이슈를 다시 읽어 새 커밋이 보일 때까지, 올리기 전 커밋 대신 이 커밋을 보여 준다
  const [moved, setMoved] = useState<{ from: string; to: string } | null>(null);
  const location = useLocation();
  const treeRef = useRef<HTMLElement>(null);
  const { drafts, setDrafts, isSaveFailed }: Drafts = useDrafts(issueNumber);
  const pathParam: string | null = searchParams.get("path");
  const view: CodeView = parseView(searchParams.get("view"));
  const isAll: boolean = searchParams.get("scope") === "all";
  const detailRef: string = codeRefOfIssue(detail);
  const codeRef: string = moved !== null && moved.from === detailRef ? moved.to : detailRef;
  const treeQuery: UseQueryResult<readonly TreeEntry[], Error> = useGetCodeTree(codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  const headQuery: UseQueryResult<string | null, Error> = useGetBranchHead(issueNumber, detail.issue.state === "open");
  const requests: SentCodeRequest[] = codeRequestsOf(detail.comments);
  const isLoaded: boolean = !treeQuery.isPending && !changesQuery.isPending;
  const entries: readonly TreeEntry[] = treeQuery.data ?? EMPTY_ENTRIES;
  // 바뀐 파일을 읽지 못해도 코드는 보여 준다. 「바뀜」 표시만 빠진다
  const changes: readonly ChangedFile[] = changesQuery.data ?? EMPTY_CHANGES;
  const draftPaths: string[] = Object.keys(drafts.files).sort();
  const draftPathsKey: string = draftPaths.join("\n");

  // 글자를 칠 때마다 이 화면이 다시 그려진다. 파일이 많은 저장소에서 버벅이지 않게 파일 나무에 넘기는 값은 바뀔 때만 새로 만든다
  const knownPaths: Set<string> = useMemo(
    () => new Set(entries.filter((entry: TreeEntry) => entry.type === "blob").map((entry: TreeEntry) => entry.path)),
    [entries],
  );
  const changedPaths: Set<string> = useMemo(
    () => new Set(changes.map((change: ChangedFile) => change.filename).filter((path: string) => knownPaths.has(path))),
    [changes, knownPaths],
  );
  const editedPaths: Set<string> = useMemo(() => new Set(draftPathsKey === "" ? [] : draftPathsKey.split("\n")), [draftPathsKey]);
  const onlyChanged: boolean = changedPaths.size > 0 && !showsAll;
  const nodes = useMemo(
    () => buildTree(onlyChanged ? onlyChangedEntries(entries, new Set([...changedPaths, ...editedPaths])) : entries, ""),
    [entries, onlyChanged, changedPaths, editedPaths],
  );
  // 주소에 파일이 없으면 바뀐 파일 가운데 첫째를 연다. 빈 화면에서 시작하지 않게
  const selectedPath: string | null = pathParam ?? [...changedPaths][0] ?? null;

  function open(path: string, nextView: CodeView = CodeView.READ, all: boolean = false): void {
    setSearchParams({ path: path, ...(nextView === CodeView.READ ? {} : { view: nextView }), ...(all ? { scope: "all" } : {}) });
  }
  // 탭이나 나무에서 다른 파일을 골라도 보는 방식을 이어 간다: 내가 고치던 파일은 편집 칸으로 열어, 수정이 사라진 것처럼 보이지 않게 한다.
  // 그 파일에서 쓸 수 없는 방식이면 화면이 「코드 보기」로 돌린다(canUse)
  const viewFor = (path: string): CodeView =>
    view === CodeView.IMPACT ? CodeView.IMPACT : editedPaths.has(path) || view === CodeView.EDIT ? CodeView.EDIT : CodeView.READ;
  const selectRef = useRef<(path: string) => void>(() => undefined);
  selectRef.current = (path: string): void => open(path, viewFor(path));
  const selectFromTree = useCallback((path: string): void => selectRef.current(path), []);

  // 파일 목록이 칸 안에서 밀릴 때 고른 파일이 가려져 있으면 보이게 민다. 화면 전체는 밀지 않는다
  useEffect(() => {
    const tree: HTMLElement | null = treeRef.current;
    const current: HTMLElement | null = tree?.querySelector<HTMLElement>("[aria-current]") ?? null;
    if (tree === null || current === null) {
      return;
    }
    const box: DOMRect = tree.getBoundingClientRect();
    const item: DOMRect = current.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom) {
      tree.scrollTop += item.top - box.top - (tree.clientHeight - item.height) / 2;
    }
  }, [pathParam, showsAll, isLoaded]);

  // 연 파일을 탭에 남긴다. 링크(보낸 요청, 영향 범위 목록)로 열어도 남는다
  useEffect(() => {
    if (selectedPath !== null) {
      setOpenPaths((paths: readonly string[]) => (paths.includes(selectedPath) ? paths : [...paths, selectedPath]));
    }
  }, [selectedPath]);

  // 주소의 파일은 파일 목록에 있을 때만 읽는다
  const selected: TreeEntry | undefined = entries.find((entry: TreeEntry) => entry.type === "blob" && entry.path === selectedPath);
  const canShow: boolean = selected !== undefined && !isBinaryPath(selected.path) && (selected.size ?? 0) <= FILE_MAX_BYTES;
  const sourceQuery: UseQueryResult<FileSource, Error> = useGetFileSource(codeRef, selected !== undefined && canShow ? selected.path : null);
  const isCommitting: boolean = useIsCommitting();
  const previewRef = useRef<HTMLElement>(null);
  const draftCount = useRef<number>(draftPaths.length);
  // 마지막 수정을 되돌리면 커밋 칸이 통째로 사라져 키보드 포커스가 문서 맨 위로 떨어진다. 파일 칸으로 데려온다
  useEffect(() => {
    if (draftPaths.length === 0 && draftCount.current > 0 && document.activeElement === document.body) {
      previewRef.current?.focus();
    }
    draftCount.current = draftPaths.length;
  }, [draftPaths.length]);

  if (treeQuery.isPending || changesQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }

  // 이 파일만 고칠 수 없는 까닭(바로 가기, UTF-8 이 아닌 글, 섞인 줄 끝). 고쳐 올리면 고친 곳 말고도 파일이 바뀐다
  const fileEditBlock: string | null = selected === undefined || !canShow ? null : editBlockOfMode(selected.mode) ?? sourceQuery.data?.editBlock ?? null;
  const unreviewed: string | null = unreviewedHeadOf(detail.pullRequest, detail.pullRequestComments);
  const block: CommitBlock | null = commitBlockOf(detail, headQuery.data, codeRef);
  const editBlock: string | null = block !== null && block.isLasting ? block.reason : null;
  const draft: Draft | undefined = selectedPath === null ? undefined : drafts.files[selectedPath];
  // 고칠 수 없는 파일이나 이슈에서 주소가 「고치기」를 가리키면 코드 보기로 돌린다. 바뀐 곳은 내 수정이 있을 때만 있다
  const canUse: Record<CodeView, boolean> = {
    [CodeView.READ]: true,
    [CodeView.EDIT]: canShow && editBlock === null && fileEditBlock === null,
    [CodeView.DIFF]: canShow && draft !== undefined,
    [CodeView.IMPACT]: selected !== undefined,
  };
  const shownView: CodeView = canUse[view] ? view : CodeView.READ;
  // 주소의 파일은 파일 목록에 있을 때만 탭으로 둔다
  const tabs: string[] = [...new Set([...openPaths, ...draftPaths, ...(selectedPath === null ? [] : [selectedPath])])]
    .filter((path: string) => knownPaths.has(path));
  const impactPaths: readonly string[] = isAll && draftPaths.length > 0 ? draftPaths : selectedPath === null ? [] : [selectedPath];

  function close(path: string): void {
    setOpenPaths((paths: readonly string[]) => paths.filter((opened: string) => opened !== path));
    if (path === selectedPath) {
      const rest: string[] = tabs.filter((tab: string) => tab !== path);
      const next: string = rest[Math.min(tabs.indexOf(path), rest.length - 1)];
      open(next, viewFor(next));
    }
  }

  function changeRange(range: LineRange | null): void {
    setSearchParams({ path: selectedPath ?? "", ...(range === null ? {} : { lines: rangeParam(range) }) }, { replace: true });
  }

  function edit(text: string, original: string): void {
    // 올리는 중에 친 글은 커밋에 실리지 않는다. 편집 칸이 잠기지만 여기서도 버린다
    if (selected !== undefined && !isCommitting) {
      setDrafts((set: DraftSet) => withDraft(set, selected.path, text, original, selected.sha ?? "", codeRef));
    }
  }

  return (
    <>
      <SentRequests issueNumber={issueNumber} requests={requests} />
      <p className={styles.intro}>
        {codeRef === "HEAD"
          ? "아직 이 이슈에서 바뀐 코드가 없어요. 지금 저장소의 코드를 보여 줘요."
          : <>이 이슈에서 작업한 코드예요. 마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code> 때의 모습이에요.</>}
        {changes.length === CHANGED_FILES_MAX ? ` 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.` : null}
      </p>
      <Ways editBlock={editBlock} />
      {changesQuery.isError ? <QueryErrorNotice error={changesQuery.error} /> : null}
      {headQuery.isError ? <QueryErrorNotice error={headQuery.error} /> : null}
      {isSaveFailed
        ? (
          <p className={styles.saveFailed} role="alert">
            고친 내용을 이 브라우저에 저장하지 못했어요(저장 공간이 찼거나 저장이 막혀 있어요). 이 화면을 닫거나 새로 고치면 고친 내용이 사라지니, 그 전에 커밋으로 올려 주세요.
          </p>
        )
        : null}
      {isUnchecked(drafts.committed, codeRef, detail) && drafts.committed !== null
        ? (
          <UncheckedNotice
            detail={detail}
            sha={drafts.committed}
            isMine
            // 이번에 연 화면에서 방금 올렸을 때만 포커스를 데려온다. 새로 고쳐서 다시 뜬 안내는 포커스를 뺏지 않는다
            focusOnShow={moved !== null}
            onDismiss={(): void => setDrafts((set: DraftSet) => ({ ...set, committed: null }))}
          />
        )
        // 다른 브라우저나 다른 사람이 올린 커밋도 리뷰 표식으로 알아내 알린다
        : unreviewed !== null && unreviewed === codeRef ? <UncheckedNotice detail={detail} sha={unreviewed} isMine={false} /> : null}
      {draftPaths.length === 0
        ? null
        : (
          <CommitPanel
            detail={detail}
            codeRef={codeRef}
            entries={entries}
            drafts={drafts}
            setDrafts={setDrafts}
            block={block}
            conflicts={conflictsOf(drafts, entries)}
            hrefOf={(path: string, isDiff: boolean): string => codePath(issueNumber, path, null, isDiff ? CodeView.DIFF : CodeView.EDIT)}
            impactHref={codePath(issueNumber, selectedPath !== null && editedPaths.has(selectedPath) ? selectedPath : draftPaths[0], null, CodeView.IMPACT, true)}
            onCommitted={(sha: string): void => setMoved({ from: detailRef, to: sha })}
          />
        )}
      <div className={styles.columns}>
        <nav ref={treeRef} className={styles.tree} data-short={onlyChanged ? "" : undefined} aria-label="파일 목록">
          {changedPaths.size === 0 ? null : (
            <label className={styles.filter}>
              <input type="checkbox" checked={onlyChanged} onChange={(event): void => setShowsAll(!event.target.checked)} />
              바뀐 파일만 보기 <span className="data">({changedPaths.size}개)</span>
            </label>
          )}
          <FileTreeView
            nodes={nodes}
            selectedPath={selectedPath}
            onSelect={selectFromTree}
            markedPaths={changedPaths}
            editedPaths={editedPaths}
            expandAll={onlyChanged}
          />
        </nav>
        <section ref={previewRef} className={styles.preview} tabIndex={-1} aria-label="파일 내용">
          {tabs.length === 0
            ? null
            : <OpenTabs paths={tabs} selectedPath={selectedPath} editedPaths={editedPaths} onSelect={(path: string): void => open(path, viewFor(path))} onClose={close} />}
          {selectedPath === null
            ? <div className={styles.blank}><EmptyState compact title="파일 목록에서 파일을 골라 주세요." description="고른 파일의 내용이 여기에 보여요." /></div>
            : (
              <>
                <div className={styles.previewHead}>
                  <h3 className={styles.path}>{selectedPath}</h3>
                  {changedPaths.has(selectedPath) ? <span className={styles.changed}>이 이슈에서 바뀜</span> : null}
                  {draft === undefined ? null : <span className={styles.editing}>고치는 중 · 아직 올리지 않음</span>}
                  <a className={styles.external} href={githubUrl(codeRef, selectedPath)} target="_blank" rel="noopener noreferrer">
                    GitHub 에서 보기(새 탭)
                  </a>
                </div>
                {/* 주소의 파일이 목록에 없으면 읽으러 가지 않는다. 주소에 적힌 아무 경로로 요청을 보내지 않게 */}
                {selected === undefined
                  ? (
                    <div className={styles.blank}>
                      <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
                    </div>
                  )
                  : (
                    <>
                      <div className={styles.views} role="group" aria-label="보는 방식">
                        {Object.values(CodeView).map((option: CodeView) => (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={shownView === option}
                            disabled={!canUse[option]}
                            onClick={(): void => open(selected.path, option, option === CodeView.IMPACT && isAll)}
                          >
                            {VIEW_LABEL[option]}
                          </button>
                        ))}
                      </div>
                      {fileEditBlock === null || editBlock !== null
                        ? null
                        : (
                          <p className={styles.noEdit}>
                            <strong>이 파일은 여기서 직접 고칠 수 없어요.</strong> {fileEditBlock} 줄을 골라 Claude 에게 고쳐 달라고 요청할 수는 있어요.
                          </p>
                        )}
                      {shownView === CodeView.IMPACT
                        ? (
                          <>
                            {draftPaths.length === 0 || (draftPaths.length === 1 && draft !== undefined)
                              ? null
                              : (
                                <fieldset className={styles.scope}>
                                  <legend>가운데에 둘 파일</legend>
                                  <label>
                                    <input type="radio" name="impact-scope" checked={!isAll} onChange={(): void => open(selected.path, CodeView.IMPACT)} />
                                    이 파일만
                                  </label>
                                  <label>
                                    <input type="radio" name="impact-scope" checked={isAll} onChange={(): void => open(selected.path, CodeView.IMPACT, true)} />
                                    <span>내가 고친 파일 <span className="data">{draftPaths.length}</span>개 모두</span>
                                  </label>
                                </fieldset>
                              )}
                            <FileImpact
                              pr={detail.pullRequest?.number ?? null}
                              codeRef={codeRef}
                              paths={impactPaths}
                              isDirty={impactPaths.some((path: string) => editedPaths.has(path))}
                              knownPaths={knownPaths}
                              hrefOf={(path: string): string => codePath(issueNumber, path, null, CodeView.IMPACT)}
                              emptyAction={detail.pullRequest?.state === "open" && block === null
                                ? <RunChecks pr={detail.pullRequest.number} label="테스터 돌리기 (표도 함께 만들어져요)" />
                                : undefined}
                            />
                          </>
                        )
                        : !canShow
                          ? <div className={styles.blank}><CannotShow url={githubUrl(codeRef, selected.path)} /></div>
                          : (
                            <FileText
                              // 파일을 바꾸면 적던 요청 글을 비운다
                              key={selected.path}
                              detail={detail}
                              codeRef={codeRef}
                              path={selected.path}
                              sourceQuery={sourceQuery}
                              change={changes.find((change: ChangedFile) => change.filename === selected.path)}
                              range={parseRangeParam(searchParams.get("lines"))}
                              onRangeChange={changeRange}
                              jumpKey={location.state?.jump === true ? location.key : undefined}
                              view={shownView}
                              draft={draft}
                              onEdit={edit}
                              isLocked={isCommitting}
                            />
                          )}
                    </>
                  )}
              </>
            )}
        </section>
      </div>
    </>
  );
}

/**
 * 이슈의 「코드」 탭입니다. 왼쪽 파일 나무, 위의 파일 탭, 가운데 코드로 이뤄져요.
 * 줄을 골라 Claude 에게 고쳐 달라고 요청하거나, 직접 고쳐 커밋으로 올리거나, 그 파일을 고치면 어디까지 번지는지(영향 범위)를 볼 수 있어요.
 */
export function IssueCodeRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  // 이슈가 바뀌면 그 이슈의 수정을 새로 읽는다
  return <Workbench key={detail.issue.number} detail={detail} />;
}
