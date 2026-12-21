import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, memo, useDeferredValue, useMemo, useState } from "react";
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
import { type LogSection, lastSections, lineKind, splitSections } from "@/features/logs/utils/sections";
import { type LogFact, type LogSummary, summarizeLog } from "@/features/logs/utils/summary";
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

/** 이 역할이 무엇을 했고 누구에게 넘겼는지. 넘겨줌은 마지막 줄을 그대로 쓸 때만 데이터 색이에요. */
function SummaryCard({ summary }: { summary: LogSummary }): JSX.Element {
  return (
    <section className={styles.result} aria-label="결과 요약">
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>넘겨줌</span>
        <span className={summary.fromLog ? "data" : undefined}>{summary.handoff === "" ? "남긴 줄이 없어요" : summary.handoff}</span>
      </p>
      {summary.facts.length === 0
        ? null
        : (
          <dl className={styles.facts}>
            {summary.facts.map((found: LogFact) => (
              <div key={found.label}>
                <dt>{found.label}</dt>
                <dd><span className={styles.tone} data-tone={found.tone} aria-hidden="true" />{found.value}</dd>
              </div>
            ))}
          </dl>
        )}
    </section>
  );
}

// 찾기를 칠 때마다 RunLog 가 다시 그려져도 줄 수천 개는 그대로 둬요
const Line = memo(function Line({ line }: { line: LogLine }): JSX.Element {
  return (
    <div className={styles.line} data-kind={lineKind(line)}>
      <span className={styles.number} aria-hidden="true">{line.number}</span>
      {/* 색만으로 알리지 않는다. 오류 줄은 ! 표시와 낭독용 글자를 함께 둔다 */}
      <span className={styles.mark} aria-hidden="true">{line.isError ? "!" : ""}</span>
      <span className={styles.text}>{line.isError ? <span className="sr-only">오류: </span> : null}{line.text}</span>
    </div>
  );
});

function RunLog({ file }: { file: LogFile }): JSX.Element {
  const path: string = logPathOf(file, "log");
  const textQuery: UseQueryResult<string, Error> = useGetLogText(path);
  const [query, setQuery] = useState<string>("");
  const [errorsOnly, setErrorsOnly] = useState<boolean>(false);
  // 모두 접기·펼치기는 구획을 새로 그려 open 을 한꺼번에 맞춘다. 낱낱이 여닫은 건 그때 풀린다
  const [allOpen, setAllOpen] = useState<boolean>(true);
  // 5MB 로그는 10만 줄쯤 된다. 나누고 분류하는 건 텍스트마다 한 번, 거르기는 입력보다 늦게 한다
  const deferredQuery: string = useDeferredValue(query);
  const parsed = useMemo(() => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines } = parseLog(textQuery.data);
    const all: LogLine[] = logLines(lines);
    return {
      header: header,
      all: all,
      errorCount: all.filter((line: LogLine) => line.isError).length,
      // 전체로 나눈 뒤 뒤에서 자르니 호출 번호가 이어지고, 잘린 구획엔 표시가 붙어요
      sections: lastSections(splitSections(all), MAX_SHOWN_LINES),
      summary: summarizeLog(header?.role ?? file.role, lines),
    };
  }, [textQuery.data, file.role]);
  const shown: LogLine[] = useMemo(
    () => (parsed === null ? [] : filterLines(parsed.all, deferredQuery, errorsOnly)),
    [parsed, deferredQuery, errorsOnly],
  );
  const isFiltering: boolean = deferredQuery.trim() !== "" || errorsOnly;
  // 거를 때는 맞는 줄만 평평하게, 아니면 구획으로 나눠 접을 수 있게
  const sections: LogSection[] = isFiltering || parsed === null ? [] : parsed.sections;
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  if (parsed === null) {
    return <QueryLoading />;
  }
  const { header, all, errorCount, summary } = parsed;
  return (
    <>
      <HeaderCard file={file} header={header} />
      <SummaryCard summary={summary} />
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
          {isFiltering || sections.length < 2
            ? null
            : (
              <button type="button" className={styles.foldAll} onClick={(): void => setAllOpen(!allOpen)}>
                {allOpen ? "모두 접기" : "모두 펼치기"}
              </button>
            )}
        </div>
        {shown.length === 0
          ? <EmptyState compact title="맞는 줄이 없어요." description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요." />
          : (
            <div className={styles.lines}>
              {isFiltering
                ? shown.slice(-MAX_SHOWN_LINES).map((line: LogLine) => <Line key={line.number} line={line} />)
                : sections.map((section: LogSection) => (
                  <details key={`${section.lines[0].number}-${allOpen}`} className={styles.section} open={allOpen}>
                    <summary>
                      {section.title}
                      <span className={styles.sectionCount}> · {section.lines.length}줄</span>
                    </summary>
                    {section.lines.map((line: LogLine) => <Line key={line.number} line={line} />)}
                  </details>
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
  // 로그 화면은 대화 흐름을 훑는 곳이라 도구 결과를 첫 줄만 보여요. 작업 공간 화면은 그대로 둬요
  const [compact, setCompact] = useState<boolean>(true);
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
      <div className={styles.tools}>
        <label className={styles.toggle}>
          <input type="checkbox" checked={compact} onChange={(event): void => setCompact(event.target.checked)} />
          도구 결과 접기
        </label>
      </div>
      <LogBody text={textQuery.data} limit={MAX_SHOWN_ENTRIES} compact={compact} />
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
