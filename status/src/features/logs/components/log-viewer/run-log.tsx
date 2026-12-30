import { useQuery } from "@tanstack/react-query";
import { memo, useDeferredValue, useMemo, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/logs/components/logs.module.css";
import { countErrorLines, filterLines, makeLogLines, parseLog } from "@/features/logs/utils/logs";
import {
  URL_LINE_PATTERN,
  getLineKind,
  makeSectionTitle,
  pickLastSections,
  removeRemoteNotices,
  splitSections,
} from "@/features/logs/utils/sections";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import { removeRunnerFolder } from "@/utils/runner-path";
import { LogDownloadButton } from "./log-download-button";
import { LogWrapToggle } from "./log-wrap-toggle";
import type { LogLine, LogSection } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

// ponytail: 5MB 로그를 줄마다 모두 그리면 화면이 멈춰서 마지막 줄만 그린다
const MAX_SHOWN_LINES = 3000;

export function RunLog({ file }: { file: LogFile }) {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  const [search, setSearch] = useState("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [allOpen, setAllOpen] = useState(true);

  const deferredSearch = useDeferredValue(search);
  const text = textQuery.data ?? "";
  const allLines = useMemo(() => readLines(text), [text]);
  const errorCount = useMemo(() => countErrorLines(allLines), [allLines]);
  const sections = useMemo(
    () => pickLastSections(splitSections(allLines), MAX_SHOWN_LINES),
    [allLines],
  );
  const foundLines = useMemo(
    () => filterLines(allLines, deferredSearch, errorsOnly),
    [allLines, deferredSearch, errorsOnly],
  );

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }

  const isFiltering = deferredSearch.trim() !== "" || errorsOnly;

  return (
    <Section
      title="실행 로그"
      hideTitle
      card={false}
      actions={
        <>
          <a
            className="button"
            href={`${getRunUrl(file.runId)}/attempts/${file.attempt}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub 에서 보기<span className="sr-only"> (새 탭)</span>
          </a>
          <LogDownloadButton name={`${file.role}-${file.runId}-${file.attempt}.log`} text={text} />
        </>
      }
    >
      <div className={styles.tools}>
        <label className="sr-only" htmlFor="log-search">
          로그에서 찾기
        </label>
        <input
          id="log-search"
          type="search"
          placeholder="찾을 말"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={errorsOnly}
            onChange={(event) => setErrorsOnly(event.target.checked)}
          />
          오류만 보기
        </label>
        <LogWrapToggle wrap={wrap} onChange={setWrap} />
        <span className={styles.count} aria-live="polite">
          <span className="data">{foundLines.length}</span>/
          <span className="data">{allLines.length}</span>줄 · 오류{" "}
          <span className="data">{errorCount}</span>줄
        </span>
        {!isFiltering && sections.length > 1 && (
          <Button className={styles.foldAll} onClick={() => setAllOpen(!allOpen)}>
            {allOpen ? "모두 접기" : "모두 펼치기"}
          </Button>
        )}
      </div>

      {foundLines.length === 0 ? (
        <EmptyState
          compact
          title="맞는 줄이 없어요."
          description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요."
        />
      ) : (
        <div
          className={styles.lines}
          data-wrap={wrap ? "true" : undefined}
          data-split={isFiltering ? undefined : "true"}
        >
          {isFiltering
            ? foundLines
                .slice(-MAX_SHOWN_LINES)
                .map((line) => <LineRow key={line.number} line={line} />)
            : sections.map((section) => (
                // key 에 allOpen 이 있어야 「모두 접기」가 하나씩 여닫은 구획까지 접는다
                <SectionBlock
                  key={`${section.lines[0].number}-${allOpen}`}
                  section={section}
                  isOpen={allOpen}
                />
              ))}
        </div>
      )}
      {foundLines.length > MAX_SHOWN_LINES && (
        <p className={styles.note}>
          마지막 {MAX_SHOWN_LINES}줄만 보여요. 앞부분은 찾기로 좁히거나 다운로드해서 보세요.
        </p>
      )}
    </Section>
  );
}

function readLines(text: string): LogLine[] {
  const texts = parseLog(text).lines.map((line) => removeRunnerFolder(line));
  return removeRemoteNotices(makeLogLines(texts));
}

function SectionBlock({ section, isOpen }: { section: LogSection; isOpen: boolean }) {
  const { stage, title, errorCount } = makeSectionTitle(section);
  return (
    <details className={styles.section} open={isOpen}>
      <summary>
        {stage !== null && <span className={styles.stage}>{stage} 단계</span>}
        <span className={styles.sectionTitle}>{title}</span>
        <span className={styles.sectionCount}>{section.lines.length}줄</span>
        {errorCount > 0 && <span className={styles.sectionErrors}>오류 {errorCount}</span>}
      </summary>
      {section.lines.map((line) => (
        <LineRow key={line.number} line={line} />
      ))}
    </details>
  );
}

const LineRow = memo(function LineRow({ line }: { line: LogLine }) {
  const isUrl = URL_LINE_PATTERN.test(line.text);
  return (
    <div className={styles.line} data-kind={getLineKind(line)}>
      <span className={styles.number} aria-hidden="true">
        {line.number}
      </span>
      <span className={styles.mark} aria-hidden="true">
        {line.isError ? "!" : ""}
      </span>
      <span className={styles.text} title={line.text}>
        {line.isError && <span className="sr-only">오류: </span>}
        {isUrl ? (
          <a href={line.text} target="_blank" rel="noopener noreferrer">
            {line.text}
          </a>
        ) : (
          line.text
        )}
      </span>
    </div>
  );
});
