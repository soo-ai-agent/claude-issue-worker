import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useDeferredValue, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { runUrl } from "@/api/issue";
import { logPathOf } from "@/api/logs";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { LOGS_PATH } from "@/config/dashboard";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import { TargetLink, roleName } from "@/features/logs/components/log-parts";
import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogFile, LogHeader, LogLine, LogList } from "@/features/logs/types/logs";
import {
  filterLines, logLines, parseLog, parseRunKey, parseTarget, sizeText,
} from "@/features/logs/utils/logs";
import { LogBody } from "@/features/workspace/components/full-log-view";
import { fullTimeText } from "@/utils/time";
import styles from "@styles/app/routes/logs/logs.module.css";

// ponytail: 5MB 로그를 줄마다 그리면 화면이 멈춘다. 그 넘는 줄은 찾기로 좁히거나 내려받아 본다
const MAX_SHOWN_LINES: number = 3000;
// Claude 대화도 같은 이유로 마지막 항목만 그린다
const MAX_SHOWN_ENTRIES: number = 500;

function download(name: string, text: string): void {
  const url: string = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link: HTMLAnchorElement = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // 바로 풀면 일부 브라우저가 받기를 취소한다
  setTimeout((): void => URL.revokeObjectURL(url), 0);
}

function HeaderCard({ file, header }: { file: LogFile; header: LogHeader | null }): JSX.Element {
  const status = header === null ? null : statusOfRun({ status: "completed", conclusion: header.status });
  return (
    <dl className={styles.summary}>
      <div><dt>역할</dt><dd>{roleName(file.role)}</dd></div>
      <div><dt>대상</dt><dd><TargetLink target={parseTarget(header?.target ?? null)} /></dd></div>
      <div><dt>결과</dt><dd>{status === null ? <NoValue /> : <StatusBadge tone={status.tone} label={status.label} />}</dd></div>
      <div><dt>시작</dt><dd>{header === null || header.started === "" ? <NoValue /> : fullTimeText(header.started)}</dd></div>
      <div><dt>끝</dt><dd>{header === null || header.finished === "" ? <NoValue /> : fullTimeText(header.finished)}</dd></div>
      <div><dt>시도</dt><dd>{file.attempt}번째</dd></div>
      <div><dt>크기</dt><dd>{sizeText(file.size)}</dd></div>
    </dl>
  );
}

function RunLog({ file }: { file: LogFile }): JSX.Element {
  const path: string = logPathOf(file, "log");
  const textQuery: UseQueryResult<string, Error> = useGetLogText(path);
  const [query, setQuery] = useState<string>("");
  const [errorsOnly, setErrorsOnly] = useState<boolean>(false);
  // 5MB 로그는 10만 줄쯤 된다. 나누고 분류하는 건 텍스트마다 한 번, 거르기는 입력보다 늦게 한다
  const deferredQuery: string = useDeferredValue(query);
  const parsed = useMemo(() => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines } = parseLog(textQuery.data);
    const all: LogLine[] = logLines(lines);
    return { header: header, all: all, errorCount: all.filter((line: LogLine) => line.isError).length };
  }, [textQuery.data]);
  const shown: LogLine[] = useMemo(
    () => (parsed === null ? [] : filterLines(parsed.all, deferredQuery, errorsOnly)),
    [parsed, deferredQuery, errorsOnly],
  );
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  if (parsed === null) {
    return <QueryLoading />;
  }
  const { header, all, errorCount } = parsed;
  return (
    <>
      <HeaderCard file={file} header={header} />
      <Section
        title="실행 로그"
        hideTitle
        card={false}
        actions={(
          <>
            <a className="button" href={`${runUrl(file.runId)}/attempts/${file.attempt}`} target="_blank" rel="noopener noreferrer">GitHub Actions 실행 보기</a>
            <button type="button" onClick={(): void => download(`${file.role}-${file.runId}-${file.attempt}.log`, textQuery.data)}>다운로드</button>
          </>
        )}
      >
        <div className={styles.tools}>
          <label className="sr-only" htmlFor="log-search">로그에서 찾기</label>
          <input id="log-search" type="search" placeholder="찾을 말" value={query} onChange={(event): void => setQuery(event.target.value)} />
          <label className={styles.toggle}>
            <input type="checkbox" checked={errorsOnly} onChange={(event): void => setErrorsOnly(event.target.checked)} />
            오류만 보기
          </label>
          <span className={styles.count} aria-live="polite">
            <span className="data">{shown.length}</span>/<span className="data">{all.length}</span>줄 · 오류 <span className="data">{errorCount}</span>줄
          </span>
        </div>
        {shown.length === 0
          ? <EmptyState compact title="맞는 줄이 없어요." description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요." />
          : (
            <div className={styles.lines}>
              {shown.slice(-MAX_SHOWN_LINES).map((line: LogLine) => (
                <div key={line.number} className={styles.line} data-error={line.isError ? "true" : undefined}>
                  <span className={styles.number} aria-hidden="true">{line.number}</span>
                  {/* 색만으로 알리지 않는다. 오류 줄은 ! 표시와 낭독용 글자를 함께 둔다 */}
                  <span className={styles.mark} aria-hidden="true">{line.isError ? "!" : ""}</span>
                  <span className={styles.text}>{line.isError ? <span className="sr-only">오류: </span> : null}{line.text}</span>
                </div>
              ))}
            </div>
          )}
        {shown.length > MAX_SHOWN_LINES
          ? <p className={styles.note}>마지막 {MAX_SHOWN_LINES}줄만 보여요. 앞부분은 찾기로 좁히거나 다운로드해서 보세요.</p>
          : null}
      </Section>
    </>
  );
}

function ClaudeLog({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "jsonl"));
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  // 5MB 를 넘어 앞을 잘랐다는 안내는 엔진이 .log 머리말 다음 줄에 적는다(jsonl 에는 JSON 만 둔다)
  return (
    <Section
      title="Claude 대화"
      hideTitle
      card={false}
      actions={<button type="button" onClick={(): void => download(`${file.role}-${file.runId}-${file.attempt}.jsonl`, textQuery.data)}>다운로드</button>}
    >
      <LogBody text={textQuery.data} limit={MAX_SHOWN_ENTRIES} />
    </Section>
  );
}

export function LogViewerRoute(): JSX.Element {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  if (logsQuery.isPending) {
    return <QueryLoading />;
  }
  if (logsQuery.isLoadingError) {
    return <QueryErrorNotice error={logsQuery.error} />;
  }
  const key = parseRunKey(params.run ?? "");
  const file: LogFile | undefined = logsQuery.data.files.find((found: LogFile) =>
    found.role === params.role && found.runId === key?.runId && found.attempt === key?.attempt);
  const view: string = file?.hasJsonl === true && searchParams.get("view") === "claude" ? "claude" : "log";
  const items: SubMenuItem[] = [
    { to: "?", label: "실행 로그", isActive: (): boolean => view === "log" },
    ...(file?.hasJsonl === true ? [{ to: "?view=claude", label: "Claude 대화", isActive: (): boolean => view === "claude" }] : []),
  ];
  return (
    <section>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={file === undefined ? LOGS_PATH : `${LOGS_PATH}?role=${file.role}`} aria-label="로그 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{file === undefined ? "로그" : `${roleName(file.role)} 로그`}</h2>
        {file === undefined ? null : <span className="data-muted">실행 {file.runId}</span>}
      </div>
      {file === undefined
        ? (
          <EmptyState
            title="이 실행의 로그가 없어요."
            description="주소가 틀렸거나 로그를 올리기 전에 끝난 실행이에요."
            action={<Link className="button" data-variant="primary" to={LOGS_PATH}>로그 목록으로</Link>}
          />
        )
        : (
          <>
            <SubMenu items={items} label="로그 종류" level={2} />
            {view === "claude" ? <ClaudeLog file={file} /> : <RunLog file={file} />}
          </>
        )}
    </section>
  );
}
