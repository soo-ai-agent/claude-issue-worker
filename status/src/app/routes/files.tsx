import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, lazy, type ReactNode, Suspense, type SyntheticEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { CHANGED_FILES_MAX } from "@/api/issue";
import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { FILES_PATH, NEW_ISSUE_PATH, REPOSITORY, branchOfIssue, filesPath, issueNumberOfBranch, issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { unreviewedHeadOf } from "@/features/dashboard/utils/merge-block";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import { useGetCodeTree } from "@/features/dashboard/hooks/use-get-code-tree";
import { useGetIssueChangedFiles } from "@/features/dashboard/hooks/use-get-issue-changed-files";
import {
  addedLinesOfPatch, codeOfRange, type CodeRow, codeRequestsOf, type LineRange, onlyChangedEntries, parseRangeParam, rangeLabel, rangeParam,
  rowsOfText, type SentCodeRequest,
} from "@/features/dashboard/utils/code-request";
import { codeRefOfIssue } from "@/features/dashboard/utils/code-ref";
import { CommitPanel, UncheckedNotice } from "@/features/editor/components/commit-panel";
import { DraftDiff } from "@/features/editor/components/draft-diff";
import { RunChecks } from "@/features/editor/components/run-checks";
import { useGetBranchHead } from "@/features/editor/hooks/use-get-branch-head";
import { useGetFileSource } from "@/features/editor/hooks/use-get-file-source";
import { useGetLineHistory } from "@/features/editor/hooks/use-get-line-history";
import { useIsCommitting } from "@/features/editor/hooks/use-is-committing";
import { type Drafts, useDrafts } from "@/features/editor/hooks/use-drafts";
import { type CommitBlock, commitBlockOf, isUnchecked } from "@/features/editor/utils/commit-block";
import { conflictsOf, type Draft, type DraftSet, editBlockOfMode, type FileSource, indentOf, toEditorText, withDraft } from "@/features/editor/utils/drafts";
import { FileImpact } from "@/features/impact/components/file-impact";
import { useGetLatestTestedPr } from "@/features/impact/hooks/use-get-latest-tested-pr";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import type { LineHistoryRange } from "@/api/line-history";
import type { ChangedFile, CodeTree, TreeEntry } from "@/features/workspace/types/workspace";
import { buildTree, isBinaryPath } from "@/features/workspace/utils/file-tree";
import { isNotFound } from "@/lib/error";
import { loadFolded, saveFolded } from "@/lib/fold";
import type { Board, IssueDetail } from "@/types/dashboard";
import type { Issue, Repository } from "@/types/github";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/files.module.css";

// 편집 칸은 CodeMirror 를 함께 싣고 있어 「파일」에서 파일을 열 때만 받는다
// 배포 뒤 예전 화면이 지워진 조각을 찾는 경우처럼 편집 칸을 받지 못하면, 화면 전체를 깨뜨리지 않고 그 자리에만 알린다
const CodeEditor = lazy(() => import("@/features/editor/components/code-editor")
  .then((module) => ({ default: module.CodeEditor }), () => ({ default: EditorMissing })));

// ponytail: 글을 읽기만 하는 대신 칸도 그리지 않는다. 새로 고치면 풀린다. 고치던 글은 이 기기에 저장돼 있다
function EditorMissing(_props: { readonly children?: ReactNode }): JSX.Element {
  return <p className={styles.missingNote} role="alert">편집 칸을 불러오지 못했어요. 화면을 새로 고쳐 주세요.</p>;
}

// 이보다 큰 파일은 화면이 버벅여서 그리지 않고 GitHub 으로 보낸다
const FILE_MAX_BYTES: number = 1_000_000;
const FILE_MAX_LINES: number = 5000;

/** 고른 파일을 보는 방식입니다. 주소의 view 값이에요. 보는 것과 고치는 것은 「코드」 하나예요. */
enum CodeView {
  CODE = "code",
  DIFF = "diff",
  IMPACT = "impact",
}

const VIEW_LABEL: Record<CodeView, string> = {
  [CodeView.CODE]: "코드",
  [CodeView.DIFF]: "바뀐 곳",
  [CodeView.IMPACT]: "영향 범위",
};

// 예전 주소의 view=read, view=edit 과 view 없는 주소는 모두 「코드」로 연다
function parseView(value: string | null): CodeView {
  return Object.values(CodeView).find((view: CodeView) => view === value) ?? CodeView.CODE;
}

// 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싼다
function githubUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${ref}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

// branch 는 주소에 적힌 브랜치 그대로다. 기본 브랜치를 주소 없이 보고 있으면 null
function codePath(branch: string | null, path: string, range: LineRange | null, view: CodeView = CodeView.CODE, isAll: boolean = false): string {
  return filesPath(branch, {
    path: path,
    ...(range === null ? {} : { lines: rangeParam(range) }),
    ...(view === CodeView.CODE ? {} : { view: view }),
    ...(isAll ? { scope: "all" } : {}),
  });
}

/** 이 이슈에 남긴 코드 수정 요청입니다. 코멘트에서 읽은 글이라 글로만 그려요. 누르면 그 파일과 줄로 가요. */
function SentRequests({ branch, requests }: { branch: string | null; requests: readonly SentCodeRequest[] }): JSX.Element | null {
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
            <Link className={styles.request} to={codePath(branch, request.path, request.range)} state={{ jump: true }}>
              <span className={styles.where}>
                <code className="data">{request.path}</code> <span className="data">{rangeLabel(request.range)}</span>
              </span>
              <span className={styles.whatText}>{request.text}</span>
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

const NO_LINES: ReadonlySet<number> = new Set();

interface AskDialogProps {
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** 요청 칸을 화면 위에 띄우는 창입니다. 긴 파일의 어느 줄에서 열어도 보던 자리를 잃지 않아요. 브라우저의 dialog 가 포커스를 가두고, 닫으면 누른 버튼으로 돌려줘요. */
function AskDialog({ onClose, children }: AskDialogProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 안의 요청 칸이 제 포커스를 잡기 전에 열고, 화면에서 빠지기 전에 닫아야 포커스가 제자리로 간다. 그래서 layout effect 다
  useLayoutEffect(() => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    dialog?.showModal();
    return (): void => dialog?.close();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={styles.ask}
      aria-label="Claude 에게 코드 수정 요청"
      // Esc 는 cancel 로 받는다(ConfirmDialog 와 같은 까닭)
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}

interface FileTextProps {
  // 이슈의 작업 브랜치를 보고 있으면 그 이슈. 기본 브랜치면 null(Claude 에게 요청하는 길이 없다)
  readonly detail: IssueDetail | null;
  // 파일을 읽는 기준. 커밋 번호이거나 HEAD(기본 브랜치)
  readonly codeRef: string;
  readonly path: string;
  // 파일의 원문. 여기서 고쳐도 되는 파일인지도 함께 온다
  readonly sourceQuery: UseQueryResult<FileSource, Error>;
  // 이 이슈에서 바뀐 파일이면 그 변경
  readonly change: ChangedFile | undefined;
  // 주소가 가리키는 줄(「보낸 수정 요청」에서 올 때)
  readonly range: LineRange | null;
  readonly jumpKey: string | undefined;
  // 코드, 바뀐 곳 가운데 하나
  readonly view: CodeView;
  // 아직 올리지 않은 내 수정. 없으면 undefined
  readonly draft: Draft | undefined;
  readonly onEdit: (text: string, original: string) => void;
  // 고칠 수 없는 까닭(닫힌 이슈, 고치면 깨지는 파일, 커밋을 올리는 중). 고칠 수 있으면 null
  readonly readOnlyReason: string | null;
  // 줄마다 고친 때 보기를 켰는지. 파일을 바꿔도 이어진다
  readonly showsHistory: boolean;
  readonly onToggleHistory: () => void;
}

/** 파일의 글을 읽어 편집 칸 하나에 그립니다. 고칠 수 없으면 같은 칸이 읽기 전용이에요. 「바뀐 곳」이면 원본과 내 수정의 차이를 그려요. */
function FileText({
  detail, codeRef, path, sourceQuery, change, range, jumpKey, view, draft, onEdit, readOnlyReason, showsHistory, onToggleHistory,
}: FileTextProps): JSX.Element {
  // Claude 에게 요청하려고 고른 줄. 요청 창이 열려 있는 동안만 있다
  const [asking, setAsking] = useState<LineRange | null>(null);
  const [requestText, setRequestText] = useState<string>("");
  const [openedBy, setOpenedBy] = useState<FormFocus>("field");
  const addedLines: Set<number> = useMemo(() => addedLinesOfPatch(change?.patch), [change?.patch]);
  // 새 커밋의 글을 받는 동안 보이는 앞 커밋의 글(isPlaceholderData)에는 새 커밋의 기록을 붙이지 않는다. 받은 뒤에 읽는다
  const isCurrentText: boolean = sourceQuery.data !== undefined && !sourceQuery.isPlaceholderData;
  const historyQuery: UseQueryResult<readonly LineHistoryRange[], Error> = useGetLineHistory(codeRef, path, showsHistory && view === CodeView.CODE && isCurrentText);
  if (sourceQuery.isPending) {
    return <QueryLoading />;
  }
  if (sourceQuery.isLoadingError) {
    return isNotFound(sourceQuery.error)
      ? <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
      : <QueryErrorNotice error={sourceQuery.error} />;
  }
  const text: string = sourceQuery.data.text;
  const rows: CodeRow[] = rowsOfText(text, addedLines);
  // NUL 글자가 있으면 글이 아닌 파일이다. 보여 줄 수 없는 파일은 고칠 수도 없다
  if (rows.length > FILE_MAX_LINES || text.includes("\0")) {
    return <CannotShow url={githubUrl(codeRef, path)} />;
  }
  const original: string = toEditorText(text);
  if (view === CodeView.DIFF) {
    return <DraftDiff path={path} original={original} draft={draft?.text ?? original} />;
  }
  const isOpen: boolean = detail?.issue.state === "open";
  // 요청에 싣는 줄 번호와 코드는 올라가 있는 코드 기준이다. 내 수정이 있으면 편집 칸의 줄 번호가 그것과 달라 요청을 막는다.
  // ponytail: 내 수정의 줄을 올라가 있는 줄로 되짚지 않는다. 먼저 올리거나 되돌리면 된다
  const isClean: boolean = draft === undefined;
  // 홀로 있는 \r(옛 맥 줄 끝)은 편집 칸에서 줄바꿈이 되지만 올라가 있는 코드의 줄 번호로는 세지 않는다. 줄이 어긋나므로 줄을 가리키지 않는다
  // 새 커밋의 글을 받는 동안 보이는 앞 커밋의 글(isPlaceholderData)도 줄이 어긋날 수 있다
  const hasOldMacEnds: boolean = /\r(?!\n)/.test(text);
  const isSameLines: boolean = isClean && !sourceQuery.isPlaceholderData && !hasOldMacEnds;
  const grow = (to: LineRange, by: FormFocus): (() => void) | null => to.start < 1 || to.end > rows.length ? null : (): void => {
    setOpenedBy(by);
    setAsking(to);
  };
  return (
    <Suspense fallback={<QueryLoading />}>
      <CodeEditor
        label={`${path} 코드`}
        path={path}
        value={draft?.text ?? original}
        indent={indentOf(text)}
        onChange={(value: string): void => onEdit(value, text)}
        readOnly={readOnlyReason !== null}
        markedLines={isSameLines ? addedLines : NO_LINES}
        picked={isSameLines && range !== null && range.end <= rows.length ? range : null}
        jumpKey={jumpKey}
        onAsk={isOpen && isSameLines ? (picked: LineRange): void => { setOpenedBy("field"); setAsking({ start: Math.min(picked.start, rows.length), end: Math.min(picked.end, rows.length) }); } : null}
        // 줄 끝이 어긋나는 파일은 줄마다의 기록을 제 줄에 붙일 수 없어 버튼을 그리지 않는다
        lineHistory={hasOldMacEnds ? null : {
          isOn: showsHistory,
          onToggle: onToggleHistory,
          original: original,
          ranges: isCurrentText ? historyQuery.data : undefined,
          // 받은 기록이 있으면 다시 읽기에 실패해도 그 기록을 계속 그린다
          error: historyQuery.isLoadingError ? historyQuery.error : null,
          onRetry: (): void => { void historyQuery.refetch(); },
        }}
      >
        {readOnlyReason === null ? null : (
          <p className={styles.noEdit} role="status">
            <strong>읽기만 할 수 있어요.</strong> {readOnlyReason}
            {detail === null || isOpen ? null : <> <Link to={NEW_ISSUE_PATH}>새 이슈 만들기</Link></>}
          </p>
        )}
        {isOpen && !isClean
          ? <p className={styles.note}>Claude 에게 요청하려면 먼저 고친 것을 커밋으로 올리거나 되돌려 주세요. 지금은 줄 번호가 올라가 있는 코드와 달라요.</p>
          : null}
        {isOpen && isClean && !isSameLines
          ? <p className={styles.note}>이 파일은 줄 번호가 올라가 있는 코드와 달라서, 줄을 골라 Claude 에게 요청할 수 없어요.</p>
          : null}
        {isClean && range !== null && range.end > rows.length
          ? <p className={styles.note} role="status">그 뒤로 코드가 바뀌어 {rangeLabel(range)}을 찾지 못했어요.</p>
          : null}
        {isSameLines && addedLines.size > 0
          ? <p className={styles.note}>줄 번호에 <span className={styles.legend}>초록 줄</span>이 그어진 줄은 이 이슈에서 더하거나 고친 줄이에요.</p>
          : null}
      </CodeEditor>
      {asking === null || !isSameLines || detail === null ? null : (
        <AskDialog onClose={(): void => setAsking(null)}>
          <CodeRequestForm
            // 범위가 바뀌면 새 칸이다. 앞 범위로 보낸 결과 문장이 남지 않는다
            key={rangeParam(asking)}
            detail={detail}
            path={path}
            range={asking}
            base={codeRef === "HEAD" ? "기본 브랜치" : codeRef.slice(0, 7)}
            lines={codeOfRange(rows, asking)}
            text={requestText}
            onTextChange={setRequestText}
            focus={openedBy}
            onGrowUp={grow({ start: asking.start - 1, end: asking.end }, "up")}
            onGrowDown={grow({ start: asking.start, end: asking.end + 1 }, "down")}
            onClose={(): void => setAsking(null)}
          />
        </AskDialog>
      )}
    </Suspense>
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
  const navRef = useRef<HTMLElement>(null);
  // 방금 닫은 탭의 자리. 닫은 뒤 그 자리에 온 탭으로 키보드 포커스를 옮기는 데만 쓴다
  const closedIndex = useRef<number | null>(null);

  // 탭이 많아 탭 줄이 옆으로 밀릴 때 고른 탭이 가려져 있으면 보이게 민다. 화면 전체는 밀지 않는다
  useEffect(() => {
    const nav: HTMLElement | null = navRef.current;
    const current: HTMLElement | null = nav?.querySelector<HTMLElement>("li[data-current]") ?? null;
    if (nav === null || current === null) {
      return;
    }
    const box: DOMRect = nav.getBoundingClientRect();
    const item: DOMRect = current.getBoundingClientRect();
    if (item.left < box.left) {
      nav.scrollLeft += item.left - box.left;
    } else if (item.right > box.right) {
      nav.scrollLeft += item.right - box.right;
    }
  }, [selectedPath]);

  // 탭을 닫으면 누른 닫기 버튼이 사라져 키보드 포커스가 문서 맨 위로 떨어진다. 그 자리에 온 탭(마지막이었으면 앞 탭)으로 데려온다
  useEffect(() => {
    if (closedIndex.current === null) {
      return;
    }
    const tabButtons: NodeListOf<HTMLElement> | undefined = navRef.current?.querySelectorAll<HTMLElement>("li > button:first-child");
    tabButtons?.[Math.min(closedIndex.current, tabButtons.length - 1)]?.focus();
    closedIndex.current = null;
  }, [paths.length]);

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {paths.map((path: string, index: number) => (
          <li key={path} data-current={path === selectedPath ? "" : undefined}>
            <button type="button" className={styles.tab} title={path} aria-current={path === selectedPath ? "true" : undefined} onClick={(): void => onSelect(path)}>
              <span className="data">{baseName(path)}</span>
              {editedPaths.has(path) ? <span className={styles.editing}>고치는 중</span> : null}
            </button>
            {editedPaths.has(path) || paths.length === 1
              ? null
              : (
                <button
                  type="button"
                  className={styles.close}
                  aria-label={`${path} 탭 닫기`}
                  onClick={(): void => {
                    closedIndex.current = index;
                    onClose(path);
                  }}
                >
                  ×
                </button>
              )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

const LIST_FOLD_KEY: string = "claude-dashboard-files-list-folded";
const EMPTY_ENTRIES: readonly TreeEntry[] = [];
const EMPTY_CHANGES: readonly ChangedFile[] = [];

interface WorkbenchProps {
  // 보는 브랜치. 커밋도 여기에 올린다
  readonly branch: string;
  // 그 브랜치가 이슈의 작업 브랜치면 그 이슈. 기본 브랜치면 null
  readonly detail: IssueDetail | null;
}

function Workbench({ branch, detail }: WorkbenchProps): JSX.Element {
  const issueNumber: number | null = detail?.issue.number ?? null;
  const [searchParams, setSearchParams] = useSearchParams();
  // 주소에 적힌 브랜치. 파일을 바꿔도 주소에 그대로 남긴다
  const branchParam: string | null = searchParams.get("branch");
  const [showsAll, setShowsAll] = useState<boolean>(false);
  // 줄마다 고친 때 보기. 다른 파일을 열어도 켠 채로 둔다
  const [showsHistory, setShowsHistory] = useState<boolean>(false);
  // 파일 목록 칸을 접었는지. 접으면 편집 칸이 그 자리까지 넓어진다. 좁은 화면에서는 CSS 가 이 값을 쓰지 않는다
  const [isListFolded, setIsListFolded] = useState<boolean>(() => loadFolded(LIST_FOLD_KEY));
  // 이번에 연 파일. 고치는 중인 파일은 여기에 없어도 탭으로 보인다
  const [openPaths, setOpenPaths] = useState<readonly string[]>([]);
  // 탭에 마지막으로 더해 본 파일. 고른 파일이 이것과 달라지면 탭에 더한다
  const [tabbedPath, setTabbedPath] = useState<string | null>(null);
  // 방금 올린 커밋. 이슈를 다시 읽어 새 커밋이 보일 때까지, 올리기 전 커밋 대신 이 커밋을 보여 준다
  const [moved, setMoved] = useState<{ from: string; to: string } | null>(null);
  const location = useLocation();
  const treeRef = useRef<HTMLElement>(null);
  const { drafts, setDrafts, isSaveFailed }: Drafts = useDrafts(branch);
  const pathParam: string | null = searchParams.get("path");
  const view: CodeView = parseView(searchParams.get("view"));
  const isAll: boolean = searchParams.get("scope") === "all";
  const headQuery: UseQueryResult<string | null, Error> = useGetBranchHead(branch, detail === null || detail.issue.state === "open");
  // 이슈는 이슈 정보가 가리키는 커밋을, 기본 브랜치는 그 브랜치의 머리 커밋을 본다. 머리를 아직 모르면 빈 글자(파일 목록을 읽지 않는다)
  const detailRef: string = detail === null ? headQuery.data ?? "" : codeRefOfIssue(detail);
  const codeRef: string = moved !== null && moved.from === detailRef ? moved.to : detailRef;
  const treeQuery: UseQueryResult<CodeTree, Error> = useGetCodeTree(codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  // 기본 브랜치에는 제 PR 이 없어, 영향 범위는 테스터가 결과를 올린 PR 의 표를 빌려 본다
  const latestPrQuery: UseQueryResult<number | null, Error> = useGetLatestTestedPr(detail === null && view === CodeView.IMPACT);
  const requests: SentCodeRequest[] = detail === null ? [] : codeRequestsOf(detail.comments);
  const isLoaded: boolean = !treeQuery.isPending && !changesQuery.isPending;
  const entries: readonly TreeEntry[] = treeQuery.data?.tree ?? EMPTY_ENTRIES;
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

  function open(path: string, nextView: CodeView = CodeView.CODE, all: boolean = false): void {
    setSearchParams({ ...(branchParam === null ? {} : { branch: branchParam }), path: path, ...(nextView === CodeView.CODE ? {} : { view: nextView }), ...(all ? { scope: "all" } : {}) });
  }
  // 탭이나 나무에서 다른 파일을 골라도 「영향 범위」는 이어 간다. 그 밖에는 「코드」로 연다
  const viewFor = (): CodeView => (view === CodeView.IMPACT ? CodeView.IMPACT : CodeView.CODE);
  const selectRef = useRef<(path: string) => void>(() => undefined);
  // 나무(memo)에는 바뀌지 않는 함수를 넘기고, 그 함수가 부를 가장 최근 것은 그린 뒤에 여기서 맞춘다
  useEffect(() => {
    selectRef.current = (path: string): void => open(path, viewFor());
  });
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
  // 접힌 동안은 목록이 그려지지 않아 잴 수 없다. 펼 때 다시 잰다
  }, [pathParam, showsAll, isLoaded, isListFolded]);

  // 연 파일을 탭에 남긴다. 링크(보낸 요청, 영향 범위 목록)로 열어도 남는다.
  // 고른 파일이 바뀐 것을 그리는 중에 알아채 바로 더한다(앞의 값을 기억해 두고 견주는 React 의 방식)
  if (selectedPath !== tabbedPath) {
    setTabbedPath(selectedPath);
    if (selectedPath !== null && !openPaths.includes(selectedPath)) {
      setOpenPaths([...openPaths, selectedPath]);
    }
  }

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

  if (detail === null && headQuery.isLoadingError) {
    return <QueryErrorNotice error={headQuery.error} />;
  }
  if (detail === null && headQuery.data === null) {
    return <EmptyState compact title="이 코드를 찾지 못했어요." description={<>저장소에 <code className="data">{branch}</code> 브랜치가 없어요. 아직 아무것도 올리지 않은 저장소일 수 있어요.</>} />;
  }
  if (treeQuery.isPending || changesQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }

  // 이 파일만 고칠 수 없는 까닭(바로 가기, UTF-8 이 아닌 글, 섞인 줄 끝). 고쳐 올리면 고친 곳 말고도 파일이 바뀐다
  const fileEditBlock: string | null = selected === undefined || !canShow ? null : editBlockOfMode(selected.mode) ?? sourceQuery.data?.editBlock ?? null;
  const unreviewed: string | null = detail === null ? null : unreviewedHeadOf(detail.pullRequest, detail.pullRequestComments);
  // 새 커밋의 파일 목록을 받는 동안은 앞 커밋의 목록이 보인다. 그 목록으로는 「그 사이 바뀐 파일」을 가려낼 수 없으니 올리기를 기다리게 한다
  const block: CommitBlock | null = treeQuery.isPlaceholderData
    ? { reason: "화면이 새 코드를 읽는 중이에요. 잠시 뒤에 올려 주세요.", isLasting: false }
    : commitBlockOf(detail, headQuery.data, codeRef);
  const editBlock: string | null = block !== null && block.isLasting ? block.reason : null;
  const draft: Draft | undefined = selectedPath === null ? undefined : drafts.files[selectedPath];
  const readOnlyReason: string | null = editBlock ?? fileEditBlock
    ?? (isCommitting ? "커밋을 올리는 중이라 잠시 고칠 수 없어요. 다 올라가면 다시 고칠 수 있어요." : null)
    // 새 커밋의 글을 받는 동안 보이는 것은 앞 커밋의 글이다. 그 위에 고치면 새 커밋의 변경을 덮으니 받을 때까지 막는다
    ?? (sourceQuery.isPlaceholderData ? "새 커밋이 올라와 새 코드를 읽는 중이에요. 곧 다시 고칠 수 있어요." : null);
  // 바뀐 곳은 내 수정이 있을 때만 있다
  const canUse: Record<CodeView, boolean> = {
    [CodeView.CODE]: true,
    [CodeView.DIFF]: canShow && draft !== undefined,
    [CodeView.IMPACT]: selected !== undefined,
  };
  const shownView: CodeView = canUse[view] ? view : CodeView.CODE;
  // 주소의 파일은 파일 목록에 있을 때만 탭으로 둔다
  const tabs: string[] = [...new Set([...openPaths, ...draftPaths, ...(selectedPath === null ? [] : [selectedPath])])]
    .filter((path: string) => knownPaths.has(path));
  const impactPaths: readonly string[] = isAll && draftPaths.length > 0 ? draftPaths : selectedPath === null ? [] : [selectedPath];

  function close(path: string): void {
    setOpenPaths((paths: readonly string[]) => paths.filter((opened: string) => opened !== path));
    if (path === selectedPath) {
      const rest: string[] = tabs.filter((tab: string) => tab !== path);
      const next: string = rest[Math.min(tabs.indexOf(path), rest.length - 1)];
      open(next, viewFor());
    }
  }

  function edit(text: string, original: string): void {
    // 고칠 수 없을 때(올리는 중 포함) 친 글은 버린다. 편집 칸이 읽기 전용이지만 여기서도 막는다
    if (selected !== undefined && readOnlyReason === null) {
      setDrafts((set: DraftSet) => withDraft(set, selected.path, text, original, selected.sha ?? "", codeRef));
    }
  }

  return (
    <>
      <SentRequests branch={branchParam} requests={requests} />
      <p className={styles.intro}>
        {detail === null
          ? <>지금 저장소의 기본 코드예요. 마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code> 때의 모습이에요.</>
          : codeRef === "HEAD"
          ? "아직 이 이슈에서 바뀐 코드가 없어요. 지금 저장소의 코드를 보여 줘요."
          : <>이 이슈에서 작업한 코드예요. 마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code> 때의 모습이에요.</>}
        {editBlock === null ? " 파일을 열면 그 자리에서 바로 고칠 수 있고, 고친 것은 커밋으로 올려야 반영돼요." : null}
        {editBlock === null && detail !== null ? " 고칠 곳을 골라 Claude 에게 맡길 수도 있어요." : null}
        {detail === null
          ? <> Claude 에게 맡기려면 <Link to={NEW_ISSUE_PATH}>이슈를 만들어 주세요</Link>.</>
          : <> <Link to={issuePath(detail.issue.number, "overview")}>이슈 <span className="data">#{detail.issue.number}</span> 로 가기</Link></>}
        {changes.length === CHANGED_FILES_MAX ? ` 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.` : null}
      </p>
      {treeQuery.data.truncated
        ? <p className={styles.saveFailed} role="status">저장소가 커서 파일 목록의 일부만 받아 왔어요. 목록에 없는 파일은 여기서 열거나 고칠 수 없어요. GitHub 에서 열어 주세요.</p>
        : null}
      {changesQuery.isError ? <QueryErrorNotice error={changesQuery.error} /> : null}
      {headQuery.isError ? <QueryErrorNotice error={headQuery.error} /> : null}
      {isSaveFailed
        ? (
          <p className={styles.saveFailed} role="alert">
            고친 내용을 이 브라우저에 저장하지 못했어요(저장 공간이 찼거나 저장이 막혀 있어요). 이 화면을 닫거나 새로 고치면 고친 내용이 사라지니, 그 전에 커밋으로 올려 주세요.
          </p>
        )
        : null}
      {detail === null
        // 기본 브랜치에 올린 커밋. 엔진은 기본 브랜치의 push 에 테스터와 리뷰어를 돌리지 않는다(템플릿 워크플로 가운데 push 에 반응하는 것은 claude-eval 뿐이다)
        ? drafts.committed !== null && drafts.committed === codeRef
          ? (
            <DirectNotice
              branch={branch}
              sha={drafts.committed}
              focusOnShow={moved !== null}
              onDismiss={(): void => setDrafts((set: DraftSet) => ({ ...set, committed: null }))}
            />
          )
          : null
        : isUnchecked(drafts.committed, codeRef, detail) && drafts.committed !== null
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
            branch={branch}
            issueNumber={issueNumber}
            codeRef={codeRef}
            entries={entries}
            drafts={drafts}
            setDrafts={setDrafts}
            block={block}
            conflicts={conflictsOf(drafts, entries)}
            hrefOf={(path: string, isDiff: boolean): string => codePath(branchParam, path, null, isDiff ? CodeView.DIFF : CodeView.CODE)}
            impactHref={codePath(branchParam, selectedPath !== null && editedPaths.has(selectedPath) ? selectedPath : draftPaths[0], null, CodeView.IMPACT, true)}
            onCommitted={(sha: string): void => setMoved({ from: detailRef, to: sha })}
          />
        )}
      <div className={styles.columns} data-list-folded={isListFolded ? "" : undefined}>
        <nav ref={treeRef} id="files-list" className={styles.tree} data-short={onlyChanged ? "" : undefined} aria-label="파일 목록">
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
          <div className={styles.tabBar}>
            {/* 목록을 접어도 이 버튼은 편집 칸 안에 남아 다시 펼 수 있고, 키보드 포커스도 그대로다 */}
            <button
              type="button"
              className={styles.fold}
              aria-expanded={!isListFolded}
              aria-controls="files-list"
              onClick={(): void => {
                setIsListFolded(!isListFolded);
                saveFolded(LIST_FOLD_KEY, !isListFolded);
              }}
            >
              <Icon name={isListFolded ? IconName.UNFOLD : IconName.FOLD} />
              {isListFolded ? "파일 목록 펴기" : "파일 목록 접기"}
            </button>
            {tabs.length === 0
              ? null
              : <OpenTabs paths={tabs} selectedPath={selectedPath} editedPaths={editedPaths} onSelect={(path: string): void => open(path, viewFor())} onClose={close} />}
          </div>
          {selectedPath === null
            ? <div className={styles.blank}><EmptyState
              compact
              title="파일 목록에서 파일을 골라 주세요."
              // 접어 둔 목록은 화면에 없으니 펴는 곳을 알려 준다. 좁은 화면은 목록을 접지 않아 CSS 가 이 말을 숨긴다
              description={<>고른 파일의 내용이 여기에 보여요.{isListFolded ? <span className={styles.foldHint}> 파일 목록은 위의 「파일 목록 펴기」로 펼 수 있어요.</span> : null}</>}
            /></div>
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
                            {detail === null && latestPrQuery.isPending ? <QueryLoading /> : detail === null && latestPrQuery.isLoadingError ? <QueryErrorNotice error={latestPrQuery.error} /> : (
                            <FileImpact
                              pr={detail === null ? latestPrQuery.data ?? null : detail.pullRequest?.number ?? null}
                              isBorrowed={detail === null}
                              codeRef={codeRef}
                              paths={impactPaths}
                              isDirty={impactPaths.some((path: string) => editedPaths.has(path))}
                              knownPaths={knownPaths}
                              hrefOf={(path: string): string => codePath(branchParam, path, null, CodeView.IMPACT)}
                              emptyAction={detail?.pullRequest?.state === "open" && block === null
                                ? <RunChecks pr={detail.pullRequest.number} label="테스터 돌리기 (표도 함께 만들어져요)" />
                                : undefined}
                            />
                            )}
                          </>
                        )
                        : !canShow
                          ? <div className={styles.blank}><CannotShow url={githubUrl(codeRef, selected.path)} /></div>
                          : (
                            <FileText
                              // 파일을 바꾸면 적던 요청 글과 편집 칸의 되돌리기 기록을 비운다
                              key={selected.path}
                              detail={detail}
                              codeRef={codeRef}
                              path={selected.path}
                              sourceQuery={sourceQuery}
                              change={changes.find((change: ChangedFile) => change.filename === selected.path)}
                              range={parseRangeParam(searchParams.get("lines"))}
                              jumpKey={location.state?.jump === true ? location.key : undefined}
                              view={shownView}
                              draft={draft}
                              onEdit={edit}
                              readOnlyReason={readOnlyReason}
                              showsHistory={showsHistory}
                              onToggleHistory={(): void => setShowsHistory((shows: boolean) => !shows)}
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

interface DirectNoticeProps {
  readonly branch: string;
  readonly sha: string;
  // 뜰 때 키보드 포커스를 데려올지. 커밋을 올린 바로 뒤에만 켠다(커밋 칸이 사라져 포커스가 갈 곳을 잃는다)
  readonly focusOnShow: boolean;
  readonly onDismiss: () => void;
}

/** 기본 브랜치에 바로 올린 커밋을 알립니다. 검사를 거치지 않고 이미 반영됐다는 사실만 말해요. */
function DirectNotice({ branch, sha, focusOnShow, onDismiss }: DirectNoticeProps): JSX.Element {
  const sectionRef = useRef<HTMLElement>(null);
  // 뜰 때의 값만 본다. 뜬 뒤에 바뀌어도 포커스를 다시 옮기지 않는다
  const focusOnShowRef = useRef<boolean>(focusOnShow);
  useEffect(() => {
    if (focusOnShowRef.current) {
      sectionRef.current?.focus();
    }
  }, []);
  return (
    <section ref={sectionRef} className={styles.direct} tabIndex={-1} aria-label="기본 코드에 올린 커밋 안내">
      <p role="status">
        <strong>커밋 <code className="data">{sha.slice(0, 7)}</code> 를 기본 코드(<code className="data">{branch}</code>)에 올렸어요.</strong>{" "}
        테스트와 리뷰 없이 바로 반영됐어요. Claude 의 테스터와 리뷰어는 이 커밋을 검사하지 않아요.
        스킬이나 Claude 설정 파일을 고쳤고 Eval 을 켜 두었다면 Eval 이 돌 수 있고, 이 저장소에 따로 둔 자동 검사나 배포가 있으면 그것도 돌 수 있어요.
      </p>
      <a href={`https://github.com/${REPOSITORY}/commit/${sha}`} target="_blank" rel="noopener noreferrer">GitHub 에서 이 커밋 보기(새 탭)</a>
      <button type="button" onClick={onDismiss}>이 안내 닫기</button>
    </section>
  );
}

function IssueWorkbench({ issueNumber }: { issueNumber: number }): JSX.Element {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending) {
    return <QueryLoading />;
  }
  if (detailQuery.isLoadingError) {
    return isNotFound(detailQuery.error)
      ? <EmptyState compact title="이 이슈를 찾지 못했어요." description={<>이슈 <span className="data">#{issueNumber}</span> 가 이 저장소에 없어요. 위에서 다른 코드를 골라 주세요.</>} />
      : <QueryErrorNotice error={detailQuery.error} />;
  }
  return <Workbench branch={branchOfIssue(issueNumber)} detail={detailQuery.data} />;
}

interface BranchPickerProps {
  readonly defaultBranch: string;
  // 지금 보는 브랜치
  readonly branch: string;
}

/** 어느 코드를 볼지 고릅니다. 기본 코드와, 열린 이슈마다 그 이슈의 작업 코드예요. 고른 것은 주소에 남아요. */
function BranchPicker({ defaultBranch, branch }: BranchPickerProps): JSX.Element {
  const navigate = useNavigate();
  // 열린 이슈는 다른 화면이 이미 읽어 둔 목록을 다시 쓴다
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const openNumbers: number[] = (boardQuery.data?.issues ?? []).filter((issue: Issue) => issue.state === "open").map((issue: Issue) => issue.number);
  const titleOf: Map<number, string> = new Map((boardQuery.data?.issues ?? []).map((issue: Issue) => [issue.number, issue.title]));
  const current: number | null = branch === defaultBranch ? null : issueNumberOfBranch(branch);
  // 닫힌 이슈처럼 목록에 없는 이슈를 보고 있으면 그것도 고를 것에 넣는다
  const numbers: number[] = current === null || openNumbers.includes(current) ? openNumbers : [current, ...openNumbers];
  return (
    <div className={styles.picker}>
      <label htmlFor="files-branch">어느 코드를 볼까요?</label>
      <select
        id="files-branch"
        value={branch}
        onChange={(event): void => { void navigate(filesPath(event.target.value === defaultBranch ? null : event.target.value)); }}
      >
        <option value={defaultBranch}>기본 코드 ({defaultBranch})</option>
        {/* 주소에 적힌 브랜치가 기본 코드도 이슈의 작업 코드도 아닐 때. 고른 값이 목록에 있어야 select 가 그 값을 보여 준다 */}
        {branch !== defaultBranch && current === null ? <option value={branch} disabled>볼 수 없는 코드</option> : null}
        {numbers.map((issueNumber: number) => (
          <option key={issueNumber} value={branchOfIssue(issueNumber)}>
            {openNumbers.includes(issueNumber) ? `이슈 #${issueNumber} 작업 중인 코드` : `이슈 #${issueNumber} 의 코드`}
            {titleOf.has(issueNumber) ? ` — ${titleOf.get(issueNumber)}` : ""}
          </option>
        ))}
      </select>
      {boardQuery.isError ? <QueryErrorNotice error={boardQuery.error} /> : null}
    </div>
  );
}

/**
 * 「파일」 화면입니다. 저장소의 파일을 열어 보고 고쳐요. 왼쪽 파일 나무, 위의 파일 탭, 가운데 편집 칸으로 이뤄져요.
 * 파일을 열면 곧바로 편집 칸에서 고쳐 커밋으로 올리거나, 그 파일을 고치면 어디까지 번지는지(영향 범위)를 볼 수 있어요.
 *
 * 처음에는 기본 브랜치를 보여 주고, 주소의 branch 로 열린 이슈의 작업 브랜치(claude/issue-N)를 고를 수 있어요.
 * 이슈의 작업 브랜치를 볼 때는 글을 골라 Claude 에게 고쳐 달라고 요청할 수도 있어요(요청은 그 이슈의 코멘트예요).
 * 기본 브랜치와 이슈의 작업 브랜치 말고는 열지 않아요. 주소에 아무 브랜치 이름을 적어도 그 이름으로 읽거나 쓰지 않아요.
 */
export function FilesRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const header: JSX.Element = <PageHeader title="파일" description="저장소의 파일을 열어 보고, 그 자리에서 고쳐 커밋으로 올려요." />;
  // data-full-width 는 앱 셸이 본문의 폭 제한을 풀게 하는 표시다. 받아 오는 중에도 같은 폭이 되게 화면 맨 바깥에 단다
  if (repositoryQuery.isPending) {
    return <div data-full-width="">{header}<QueryLoading /></div>;
  }
  if (repositoryQuery.isLoadingError) {
    return <div data-full-width="">{header}<QueryErrorNotice error={repositoryQuery.error} /></div>;
  }
  const defaultBranch: string = repositoryQuery.data.default_branch;
  const branch: string = searchParams.get("branch") ?? defaultBranch;
  const issueNumber: number | null = issueNumberOfBranch(branch);
  return (
    <div data-full-width="">
      {header}
      <BranchPicker defaultBranch={defaultBranch} branch={branch} />
      {/* 브랜치가 바뀌면 그 브랜치의 수정을 새로 읽는다 */}
      {branch === defaultBranch
        ? <Workbench key={branch} branch={branch} detail={null} />
        : issueNumber === null
          ? (
            <EmptyState
              compact
              title="여기서는 볼 수 없는 코드예요."
              description={<>주소에 적힌 <code className="data">{branch}</code> 는 기본 코드도, 이슈의 작업 코드도 아니에요. 위에서 볼 코드를 골라 주세요.</>}
              action={<Link className="button" to={FILES_PATH}>기본 코드 보기</Link>}
            />
          )
          : <IssueWorkbench key={branch} issueNumber={issueNumber} />}
    </div>
  );
}
