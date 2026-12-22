import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useEffect, useRef, useState } from "react";
import { Link, useLocation, useOutletContext, useSearchParams } from "react-router-dom";

import { ApiError } from "@/api/common/api-error";
import { CHANGED_FILES_MAX } from "@/api/issue";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { REPOSITORY, issuePath } from "@/config/dashboard";
import { CodeRequestGuide, SelectableCode } from "@/features/dashboard/components/selectable-code";
import { codeRefOfIssue, useGetCodeTree, useGetIssueChangedFiles } from "@/features/dashboard/hooks/use-get-issue-code";
import {
  addedLinesOfPatch, codeRequestsOf, type LineRange, onlyChangedEntries, parseRangeParam, rangeLabel, rangeParam, rowsOfText,
  type SentCodeRequest,
} from "@/features/dashboard/utils/code-request";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { useGetFileView } from "@/features/workspace/hooks/use-get-file-view";
import type { ChangedFile, TreeEntry } from "@/features/workspace/types/workspace";
import { buildTree, isBinaryPath } from "@/features/workspace/utils/file-tree";
import type { IssueDetail } from "@/types/dashboard";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/issues/issue/code.module.css";

// 이보다 큰 파일은 화면이 버벅여서 그리지 않고 GitHub 으로 보낸다
const FILE_MAX_BYTES: number = 1_000_000;
const FILE_MAX_LINES: number = 5000;

// 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싼다
function githubUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${ref}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function codePath(issueNumber: number, path: string, range: LineRange | null): string {
  const lines: string = range === null ? "" : `&lines=${rangeParam(range)}`;
  return issuePath(issueNumber, `code?path=${encodeURIComponent(path)}${lines}`);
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
      description={<>그림처럼 글이 아니거나 너무 큰 파일이에요. <a href={url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a></>}
    />
  );
}

interface FileCodeProps {
  readonly detail: IssueDetail;
  // 파일을 읽는 기준. 커밋 번호이거나 HEAD(기본 브랜치)
  readonly codeRef: string;
  readonly path: string;
  // 이 이슈에서 바뀐 파일이면 그 변경
  readonly change: ChangedFile | undefined;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
  readonly jumpKey: string | undefined;
}

function FileCode({ detail, codeRef, path, change, range, onRangeChange, jumpKey }: FileCodeProps): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetFileView(codeRef, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return viewQuery.error instanceof ApiError && viewQuery.error.status === 404
      ? <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />
      : <QueryErrorNotice error={viewQuery.error} />;
  }
  const text: string = viewQuery.data;
  if (text === "") {
    return <EmptyState compact title="빈 파일이에요." description="아직 아무 내용도 없어요." />;
  }
  const addedLines: Set<number> = addedLinesOfPatch(change?.patch);
  const rows = rowsOfText(text, addedLines);
  // NUL 글자가 있으면 글이 아닌 파일이다
  if (rows.length > FILE_MAX_LINES || text.includes("\0")) {
    return <CannotShow url={githubUrl(codeRef, path)} />;
  }
  return (
    <>
      <p className={styles.howTo}>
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

export function IssueCodeRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showsAll, setShowsAll] = useState<boolean>(false);
  const location = useLocation();
  const treeRef = useRef<HTMLElement>(null);
  const pathParam: string | null = searchParams.get("path");
  const codeRef: string = codeRefOfIssue(detail);
  const treeQuery: UseQueryResult<readonly TreeEntry[], Error> = useGetCodeTree(codeRef);
  const changesQuery: UseQueryResult<readonly ChangedFile[], Error> = useGetIssueChangedFiles(detail);
  const requests: SentCodeRequest[] = codeRequestsOf(detail.comments);
  const isLoaded: boolean = !treeQuery.isPending && !changesQuery.isPending;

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

  if (treeQuery.isPending || changesQuery.isPending) {
    return <QueryLoading />;
  }
  if (treeQuery.isLoadingError) {
    return <QueryErrorNotice error={treeQuery.error} />;
  }

  // 바뀐 파일을 읽지 못해도 코드는 보여 준다. 「바뀜」 표시만 빠진다
  const changes: readonly ChangedFile[] = changesQuery.data ?? [];
  const files: readonly TreeEntry[] = treeQuery.data.filter((entry: TreeEntry) => entry.type === "blob");
  const changedPaths: Set<string> = new Set(
    changes.map((change: ChangedFile) => change.filename).filter((path: string) => files.some((file: TreeEntry) => file.path === path)),
  );
  const onlyChanged: boolean = changedPaths.size > 0 && !showsAll;
  // 주소에 파일이 없으면 바뀐 파일 가운데 첫째를 연다. 빈 화면에서 시작하지 않게
  const selectedPath: string | null = pathParam ?? [...changedPaths][0] ?? null;
  const selected: TreeEntry | undefined = files.find((file: TreeEntry) => file.path === selectedPath);

  function changeRange(range: LineRange | null): void {
    setSearchParams({ path: selectedPath ?? "", ...(range === null ? {} : { lines: rangeParam(range) }) }, { replace: true });
  }

  return (
    <>
      <SentRequests issueNumber={detail.issue.number} requests={requests} />
      <p className={styles.intro}>
        {codeRef === "HEAD"
          ? "아직 이 이슈에서 바뀐 코드가 없어요. 지금 저장소의 코드를 보여 줘요."
          : <>이 이슈에서 작업한 코드예요. 마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code> 때의 모습이에요.</>}
        {changes.length === CHANGED_FILES_MAX ? ` 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.` : null}
      </p>
      {changesQuery.isError ? <QueryErrorNotice error={changesQuery.error} /> : null}
      <div className={styles.columns}>
        <nav ref={treeRef} className={styles.tree} data-short={onlyChanged ? "" : undefined} aria-label="파일 목록">
          {changedPaths.size === 0 ? null : (
            <label className={styles.filter}>
              <input type="checkbox" checked={onlyChanged} onChange={(event): void => setShowsAll(!event.target.checked)} />
              바뀐 파일만 보기 <span className="data">({changedPaths.size}개)</span>
            </label>
          )}
          <FileTreeView
            nodes={buildTree(onlyChanged ? onlyChangedEntries(treeQuery.data, changedPaths) : treeQuery.data, "")}
            selectedPath={selectedPath}
            onSelect={(path: string): void => setSearchParams({ path: path })}
            markedPaths={changedPaths}
            expandAll={onlyChanged}
          />
        </nav>
        <section className={styles.preview} aria-label="파일 내용">
          {selectedPath === null
            ? <div className={styles.blank}><EmptyState compact title="파일 목록에서 파일을 골라 주세요." description="고른 파일의 내용이 여기에 보여요." /></div>
            : (
              <>
                <div className={styles.previewHead}>
                  <h3 className={styles.path}>{selectedPath}</h3>
                  {changedPaths.has(selectedPath) ? <span className={styles.changed}>이 이슈에서 바뀜</span> : null}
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
                  : isBinaryPath(selectedPath) || (selected.size ?? 0) > FILE_MAX_BYTES
                    ? <div className={styles.blank}><CannotShow url={githubUrl(codeRef, selectedPath)} /></div>
                    : (
                      <FileCode
                        // 파일을 바꾸면 적던 요청 글을 비운다
                        key={selectedPath}
                        detail={detail}
                        codeRef={codeRef}
                        path={selectedPath}
                        change={changes.find((change: ChangedFile) => change.filename === selectedPath)}
                        range={parseRangeParam(searchParams.get("lines"))}
                        onRangeChange={changeRange}
                        jumpKey={location.state?.jump === true ? location.key : undefined}
                      />
                    )}
              </>
            )}
        </section>
      </div>
    </>
  );
}
