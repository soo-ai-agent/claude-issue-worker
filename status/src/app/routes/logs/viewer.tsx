import type { UseQueryResult } from "@tanstack/react-query";
import { Fragment, type JSX, type ReactNode, memo, useDeferredValue, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { logPathOf } from "@/api/logs";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { LOGS_PATH, issuePath, runUrl } from "@/config/dashboard";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import { IssueLink, TargetLink, roleName } from "@/features/logs/components/log-parts";
import { type LogIssues, useGetLogIssues } from "@/features/logs/hooks/use-get-log-issues";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogFile, LogHeader, LogLine, LogList, LogRowTarget } from "@/features/logs/types/logs";
import {
  filterLines, logLines, parseLog, parseRunKey, parseTarget, sizeText,
} from "@/features/logs/utils/logs";
import { type LogSection, STAGE_PATTERN, lastSections, lineKind, splitSections, tidyRemoteLines } from "@/features/logs/utils/sections";
import { didOfLog } from "@/features/logs/utils/did";
import { type LogFact, type LogSummary, summarizeLog } from "@/features/logs/utils/summary";
import { shortenRunnerPath } from "@/features/logs/utils/paths";
import { baseIssueOf, parseRunTarget } from "@/features/logs/utils/rows";
import { LogBody } from "@/features/workspace/components/full-log-view";
import type { WorkflowRun } from "@/types/github";
import { clockText, fullTimeText } from "@/utils/time";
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

/** 시작과 끝 사이를 "1분 12초" 처럼 써요. */
function spanText(started: string, finished: string): string {
  const seconds: number = Math.max(0, Math.round((Date.parse(finished) - Date.parse(started)) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

/** 제목 아래 한 줄: 기반 이슈 · 대상 · 결과 · 시각(걸린 시간) · n번째 시도 · 크기. 역할은 제목에 있어 빼고, 없는 값은 건너뛰어요. */
function MetaLine({ file, header }: { file: LogFile; header: LogHeader | null }): JSX.Element {
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const run: WorkflowRun | undefined = runsQuery.data?.get(file.runId);
  // 목록과 같이 머리말이 먼저, 없으면 실행 이름에서 읽어요. 대화로 작업은 실행 이름에만 있어요
  const target: LogRowTarget | null = parseTarget(header?.target ?? null) ?? (run === undefined ? null : parseRunTarget(run.display_title));
  // PR 로 돈 테스터·리뷰어도 어느 이슈의 일인지 먼저 보여 줘요. 이슈는 대시보드로, PR 은 GitHub 으로 가요
  const issues: LogIssues = useGetLogIssues();
  const issue: number | null = baseIssueOf(header, target, issues.issueOfPull);
  const status = header === null || header.status === "" ? null : statusOfRun({ status: "completed", conclusion: header.status });
  const started: string = header?.started ?? "";
  const finished: string = header?.finished ?? "";
  const parts: { key: string; node: ReactNode }[] = [
    ...(issue === null
      ? []
      : [{ key: "issue", node: <IssueLink number={issue} title={issues.titleOf(issue)} to={issuePath(issue, "overview")} /> }]),
    ...(target === null || (target.kind === "issue" && issue !== null) ? [] : [{ key: "target", node: <TargetLink target={target} /> }]),
    ...(status === null ? [] : [{ key: "status", node: <StatusBadge tone={status.tone} label={status.label} /> }]),
    ...(started === ""
      ? []
      : [{
        key: "time",
        node: (
          <span className="data" title={fullTimeText(started)}>
            {clockText(started)}
            {finished === "" ? null : ` → ${clockText(finished)} (${spanText(started, finished)})`}
          </span>
        ),
      }]),
    ...(file.attempt > 1 ? [{ key: "attempt", node: <span><span className="data">{file.attempt}</span>번째 시도</span> }] : []),
    { key: "size", node: <span className="data">{sizeText(file.size)}</span> },
  ];
  return (
    <p className={styles.meta}>
      {parts.map((part, index: number) => (
        <Fragment key={part.key}>
          {index === 0 ? null : <span className={styles.dot} aria-hidden="true">·</span>}
          {part.node}
        </Fragment>
      ))}
    </p>
  );
}

/** 「마지막 조치 — 까닭」처럼 줄표로 이은 값은 앞을 값으로, 뒤를 흐린 까닭으로 나눠요. */
function FactValue({ value }: { value: string }): JSX.Element {
  const index: number = value.indexOf(" — ");
  if (index === -1) {
    return <>{value}</>;
  }
  return <>{value.slice(0, index)} <span className="data-muted">{value.slice(index + 3)}</span></>;
}

/** 이 역할이 무엇을 했고 누구에게 넘겼는지. 목록의 「결과」 칸과 같은 이름이에요. 마지막 줄을 그대로 쓸 때만 데이터 색이에요. */
function SummaryCard({ summary, did }: { summary: LogSummary; did: string }): JSX.Element {
  return (
    <section className={styles.result} aria-label="결과 요약">
      {/* 목록의 「한 일」 칸과 같은 문장이에요. 로그에서 읽은 글이라 데이터 색이에요 */}
      {did === "" ? null : <p className={styles.did}><span className={styles.handoffLabel}>한 일</span><span className="data">{did}</span></p>}
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>결과</span>
        <span className={summary.fromLog ? "data" : undefined}>{summary.handoff === "" ? "남긴 줄이 없어요" : summary.handoff}</span>
      </p>
      {summary.facts.length === 0
        ? null
        : (
          <dl className={styles.facts}>
            {summary.facts.map((found: LogFact) => (
              <div key={found.label}>
                <dt>{found.label}</dt>
                <dd><span className={styles.tone} data-tone={found.tone} aria-hidden="true" /><span><FactValue value={found.value} /></span></dd>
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
      <span className={styles.text} title={line.text}>
        {line.isError ? <span className="sr-only">오류: </span> : null}
        {/* git push 가 남긴 PR 주소 같은 맨 주소 줄은 링크로 */}
        {/^https?:\/\/\S+$/.test(line.text) ? <a href={line.text} target="_blank" rel="noopener noreferrer">{line.text}</a> : line.text}
      </span>
    </div>
  );
});

/** 끄면 긴 줄을 … 로 잘라 한 줄씩, 켜면 줄을 바꿔 다 보여 줘요. */
function WrapToggle({ wrap, onChange }: { wrap: boolean; onChange: (wrap: boolean) => void }): JSX.Element {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" checked={wrap} onChange={(event): void => onChange(event.target.checked)} />
      긴 줄 펼치기
    </label>
  );
}

/**
 * 두 탭 위에 함께 두는 머리: 대상·상태·시각·크기 한 줄과 결과 요약이에요. 탭을 바꿔도 자리가 그대로예요.
 * .log 를 못 읽으면 크기만 보여요. 읽는 중·오류는 실행 로그 탭이 알려요.
 */
function LogHead({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "log"));
  // ponytail: 실행 로그 탭도 같은 원문을 따로 나눠요. 캐시는 같아 요청은 한 번이에요
  const parsed = useMemo(() => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { header, lines } = parseLog(textQuery.data);
    const role: string = header?.role ?? file.role;
    return { header: header, summary: summarizeLog(role, lines), did: didOfLog(header, role, lines) };
  }, [textQuery.data, file.role]);
  return (
    <>
      <MetaLine file={file} header={parsed?.header ?? null} />
      {parsed === null ? null : <SummaryCard summary={parsed.summary} did={parsed.did} />}
    </>
  );
}

function RunLog({ file }: { file: LogFile }): JSX.Element {
  const path: string = logPathOf(file, "log");
  const textQuery: UseQueryResult<string, Error> = useGetLogText(path);
  const [query, setQuery] = useState<string>("");
  const [errorsOnly, setErrorsOnly] = useState<boolean>(false);
  const [wrap, setWrap] = useState<boolean>(false);
  // 모두 접기·펼치기는 구획을 새로 그려 open 을 한꺼번에 맞춘다. 낱낱이 여닫은 건 그때 풀린다
  const [allOpen, setAllOpen] = useState<boolean>(true);
  // 5MB 로그는 10만 줄쯤 된다. 나누고 분류하는 건 텍스트마다 한 번, 거르기는 입력보다 늦게 한다
  const deferredQuery: string = useDeferredValue(query);
  const parsed = useMemo(() => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { lines } = parseLog(textQuery.data);
    // 러너 경로를 줄 텍스트에서 바로 떼요. 그래야 찾기("src/cart.js")와 보이는 글자가 같아요. 다운로드는 원문 그대로예요
    const all: LogLine[] = tidyRemoteLines(logLines(lines.map(shortenRunnerPath)));
    return {
      all: all,
      errorCount: all.filter((line: LogLine) => line.isError).length,
      // 전체로 나눈 뒤 뒤에서 자르니 호출 번호가 이어지고, 잘린 구획엔 표시가 붙어요
      sections: lastSections(splitSections(all), MAX_SHOWN_LINES),
    };
  }, [textQuery.data]);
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
  const { all, errorCount } = parsed;
  return (
    <>
      <Section
        title="실행 로그"
        hideTitle
        card={false}
        actions={(
          <>
            <a className="button" href={`${runUrl(file.runId)}/attempts/${file.attempt}`} target="_blank" rel="noopener noreferrer">GitHub 에서 보기<span className="sr-only"> (새 탭)</span></a>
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
          <WrapToggle wrap={wrap} onChange={setWrap} />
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
            <div className={styles.lines} data-wrap={wrap ? "true" : undefined} data-split={isFiltering ? undefined : "true"}>
              {isFiltering
                ? shown.slice(-MAX_SHOWN_LINES).map((line: LogLine) => <Line key={line.number} line={line} />)
                : sections.map((section: LogSection) => (
                  <details key={`${section.lines[0].number}-${allOpen}`} className={styles.section} open={allOpen}>
                    <SectionTitle section={section} />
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
  const [wrap, setWrap] = useState<boolean>(false);
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  // 5MB 를 넘어 앞을 잘랐다는 안내는 엔진이 .log 머리말 다음 줄에 적는다(jsonl 에는 JSON 만 둔다)
  return (
    <Section title="Claude 대화" hideTitle card={false}>
      <div className={styles.tools}>
        <label className={styles.toggle}>
          <input type="checkbox" checked={compact} onChange={(event): void => setCompact(event.target.checked)} />
          도구 결과 접기
        </label>
        <WrapToggle wrap={wrap} onChange={setWrap} />
        <button type="button" className={styles.foldAll} onClick={(): void => download(`${file.role}-${file.runId}-${file.attempt}.jsonl`, textQuery.data)}>
          다운로드
        </button>
      </div>
      <LogBody text={textQuery.data} limit={MAX_SHOWN_ENTRIES} compact={compact} wrap={wrap} />
    </Section>
  );
}

/** 구획 머리입니다. 엔진의 단계 줄("1/4 준비 — …")이면 단계 번호를 따로 보여 줘요. */
function SectionTitle({ section }: { section: LogSection }): JSX.Element {
  const stage: RegExpExecArray | null = STAGE_PATTERN.exec(section.title);
  const title: string = stage === null ? section.title : section.title.slice(stage[0].length);
  const errors: number = section.lines.filter((line: LogLine) => line.isError).length;
  return (
    <summary>
      {stage === null ? null : <span className={styles.stage}>{stage[1]}/{stage[2]} 단계</span>}
      <span className={styles.sectionTitle}>{title}</span>
      <span className={styles.sectionCount}>{section.lines.length}줄</span>
      {errors === 0 ? null : <span className={styles.sectionErrors}>오류 {errors}</span>}
    </summary>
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
            action={<Link className="button" data-variant="primary" to={LOGS_PATH}>로그 목록으로</Link>}
          />
        )
        : (
          <>
            <LogHead file={file} />
            <SubMenu items={items} label="로그 종류" level={2} />
            {view === "claude" ? <ClaudeLog file={file} /> : <RunLog file={file} />}
          </>
        )}
    </section>
  );
}
