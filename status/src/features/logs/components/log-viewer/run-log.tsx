import { type UseQueryResult } from "@tanstack/react-query";
import { memo, useDeferredValue, useMemo, useState, type ChangeEvent, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { getRunUrl } from "@/config/dashboard";
import styles from "@/features/logs/components/logs.module.css";
import { countErrorLines, filterLines, makeLogLines, parseLog } from "@/features/logs/utils/logs";
import { URL_LINE_PATTERN, getLineKind, makeSectionTitle, pickLastSections, removeRemoteNotices, splitSections, type SectionTitle } from "@/features/logs/utils/sections";
import { getLogFilePath } from "@/lib/github/logs";
import { getRunKey } from "@/utils/log-file";
import { removeRunnerFolder } from "@/utils/runner-path";
import { LogDownloadButton } from "./log-download-button";
import { LogToggle } from "./log-toggle";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import type { LogFile } from "@/types/log-file";
import baseStyles from "@/components/ui/base.module.css";
import { useGetLogText } from "@/hooks/use-get-log-text";

// ponytail: 5MB 로그를 줄마다 모두 그리면 화면이 멈춰서 마지막 줄만 그린다
const MAX_SHOWN_LINES: number = 3000;

export function RunLog({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "log"));
  const [search, setSearch] = useState<string>("");
  const [isOnlyErrors, setIsOnlyErrors] = useState<boolean>(false);
  const [isWrapped, setIsWrapped] = useState<boolean>(false);
  const [isAllOpen, setIsAllOpen] = useState<boolean>(true);

  const deferredSearch: string = useDeferredValue(search);
  const text: string = textQuery.data ?? "";
  const allLines: LogLine[] = useMemo((): LogLine[] => readLines(text), [text]);
  const errorCount: number = useMemo((): number => countErrorLines(allLines), [allLines]);
  const sections: LogSection[] = useMemo((): LogSection[] => pickLastSections(splitSections(allLines), MAX_SHOWN_LINES), [allLines]);
  const foundLines: LogLine[] = useMemo((): LogLine[] => filterLines(allLines, deferredSearch, isOnlyErrors), [allLines, deferredSearch, isOnlyErrors]);

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }

  const isFiltering: boolean = deferredSearch.trim() !== "" || isOnlyErrors;

  return (
    <Section
      title="실행 로그"
      hideTitle
      card={false}
      actions={
        <>
          <a className={baseStyles.button} data-button="" href={`${getRunUrl(file.runId)}/attempts/${file.attempt}`} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기<span className={baseStyles.srOnly}> (새 탭)</span>
          </a>
          <LogDownloadButton name={`${file.role}-${getRunKey(file)}.log`} text={text} />
        </>
      }
    >
      <div className={styles.tools}>
        <label className={baseStyles.srOnly} htmlFor="log-search">
          로그에서 찾기
        </label>
        <input id="log-search" type="search" placeholder="찾을 말" value={search} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setSearch(event.target.value)} />
        <LogToggle label="오류만 보기" isOn={isOnlyErrors} onChange={setIsOnlyErrors} />
        <LogToggle label="긴 줄 펼치기" isOn={isWrapped} onChange={setIsWrapped} />
        <span className={styles.count} aria-live="polite">
          <span className={baseStyles.data}>{foundLines.length}</span>/<span className={baseStyles.data}>{allLines.length}</span>줄 · 오류 <span className={baseStyles.data}>{errorCount}</span>줄
        </span>
        {!isFiltering && sections.length > 1 ? (
          <Button className={styles.foldAll} onClick={(): void => setIsAllOpen(!isAllOpen)}>
            {isAllOpen ? "모두 접기" : "모두 펼치기"}
          </Button>
        ) : (
          <></>
        )}
      </div>

      <LogLines foundLines={foundLines} sections={sections} isFiltering={isFiltering} isAllOpen={isAllOpen} isWrapped={isWrapped} />
      {foundLines.length > MAX_SHOWN_LINES ? <p className={styles.note}>마지막 {MAX_SHOWN_LINES}줄만 보여요. 앞부분은 찾기로 좁히거나 다운로드해서 보세요.</p> : <></>}
    </Section>
  );
}

function readLines(text: string): LogLine[] {
  const texts: string[] = parseLog(text).lines.map((line: string): string => removeRunnerFolder(line));
  return removeRemoteNotices(makeLogLines(texts));
}

interface LogLinesProps {
  foundLines: LogLine[];
  sections: LogSection[];
  isFiltering: boolean;
  isAllOpen: boolean;
  isWrapped: boolean;
}

function LogLines({ foundLines, sections, isFiltering, isAllOpen, isWrapped }: LogLinesProps): JSX.Element {
  if (foundLines.length === 0) {
    return <EmptyState compact title="맞는 줄이 없어요." description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요." />;
  }
  const wrapMark: "true" | undefined = isWrapped ? "true" : undefined;
  if (isFiltering) {
    return (
      <div className={styles.lines} data-wrap={wrapMark}>
        {foundLines.slice(-MAX_SHOWN_LINES).map(
          (line: LogLine): JSX.Element => (
            <LineRow key={line.number} line={line} />
          ),
        )}
      </div>
    );
  }
  return (
    <div className={styles.lines} data-wrap={wrapMark} data-split="true">
      {sections.map(
        (section: LogSection): JSX.Element => (
          // key 에 isAllOpen 이 있어야 「모두 접기」가 하나씩 여닫은 구획까지 접는다
          <SectionBlock key={`${section.lines[0].number}-${isAllOpen}`} section={section} isOpen={isAllOpen} />
        ),
      )}
    </div>
  );
}

function SectionBlock({ section, isOpen }: { section: LogSection; isOpen: boolean }): JSX.Element {
  const { stage, title, errorCount }: SectionTitle = makeSectionTitle(section);
  return (
    <details className={styles.section} open={isOpen}>
      <summary>
        {stage !== null ? <span className={styles.stage}>{stage} 단계</span> : <></>}
        <span className={styles.sectionTitle}>{title}</span>
        <span className={styles.sectionCount}>{section.lines.length}줄</span>
        {errorCount > 0 ? <span className={styles.sectionErrors}>오류 {errorCount}</span> : <></>}
      </summary>
      {section.lines.map(
        (line: LogLine): JSX.Element => (
          <LineRow key={line.number} line={line} />
        ),
      )}
    </details>
  );
}

const LineRow = memo(function LineRow({ line }: { line: LogLine }): JSX.Element {
  const isUrl: boolean = URL_LINE_PATTERN.test(line.text);
  return (
    <div className={styles.line} data-kind={getLineKind(line)}>
      <span className={styles.number} aria-hidden="true">
        {line.number}
      </span>
      <span className={styles.mark} aria-hidden="true">
        {line.isError ? "!" : ""}
      </span>
      <span className={styles.text} title={line.text}>
        {line.isError ? <span className={baseStyles.srOnly}>오류: </span> : <></>}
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
