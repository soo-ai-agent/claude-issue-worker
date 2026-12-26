import { type ChangeEvent, type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { runUrl } from "@/config/dashboard";
import { MAX_SHOWN_LINES, type RunLogView, useRunLog } from "@/features/logs/hooks/use-run-log";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import type { LogFile } from "@/types/log-file";
import styles from "@/features/logs/components/logs.module.css";
import { LogDownloadButton } from "./log-download-button";
import { LogLineRow } from "./log-line-row";
import { LogSectionBlock } from "./log-section-block";
import { LogWrapToggle } from "./log-wrap-toggle";

/** 「실행 로그」 탭입니다. 엔진이 남긴 .log 를 구획으로 나눠 보여 주고, 찾을 말과 「오류만 보기」로 걸러요. */
export function RunLog({ file }: { file: LogFile }): JSX.Element {
  const log: RunLogView = useRunLog(file);
  const [wrap, setWrap] = useState<boolean>(false);
  // 모두 접기·펼치기는 구획을 새로 그려 open 을 한꺼번에 맞춘다. 낱낱이 여닫은 건 그때 풀린다
  const [allOpen, setAllOpen] = useState<boolean>(true);

  if (log.status === "pending") {
    return <QueryLoading />;
  }
  if (log.status === "error") {
    return <QueryErrorNotice error={log.error} />;
  }

  // 위 return 으로 좁힌 log 를 쓰므로 화살표 함수로 둔다
  const handleQueryChange: (event: ChangeEvent<HTMLInputElement>) => void = (event: ChangeEvent<HTMLInputElement>): void => {
    log.changeQuery(event.target.value);
  };

  const handleErrorsOnlyChange: (event: ChangeEvent<HTMLInputElement>) => void = (event: ChangeEvent<HTMLInputElement>): void => {
    log.changeErrorsOnly(event.target.checked);
  };

  function toggleAllOpen(): void {
    setAllOpen((previous: boolean): boolean => !previous);
  }

  return (
    <Section
      title="실행 로그"
      hideTitle
      card={false}
      actions={(
        <>
          <a className="button" href={`${runUrl(file.runId)}/attempts/${file.attempt}`} target="_blank" rel="noopener noreferrer">GitHub 에서 보기<span className="sr-only"> (새 탭)</span></a>
          <LogDownloadButton name={`${file.role}-${file.runId}-${file.attempt}.log`} text={log.text} />
        </>
      )}
    >
      <div className={styles.tools}>
        <label className="sr-only" htmlFor="log-search">로그에서 찾기</label>
        <input id="log-search" type="search" placeholder="찾을 말" value={log.query} onChange={handleQueryChange} />
        <label className={styles.toggle}>
          <input type="checkbox" checked={log.errorsOnly} onChange={handleErrorsOnlyChange} />
          오류만 보기
        </label>
        <LogWrapToggle wrap={wrap} onChange={setWrap} />
        <span className={styles.count} aria-live="polite">
          <span className="data">{log.shownCount}</span>/<span className="data">{log.lineCount}</span>줄 · 오류 <span className="data">{log.errorCount}</span>줄
        </span>
        {log.isFiltering || log.sections.length < 2
          ? null
          : <Button className={styles.foldAll} onClick={toggleAllOpen}>{allOpen ? "모두 접기" : "모두 펼치기"}</Button>}
      </div>
      {log.shownCount === 0
        ? <EmptyState compact title="맞는 줄이 없어요." description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요." />
        : (
          <div className={styles.lines} data-wrap={wrap ? "true" : undefined} data-split={log.isFiltering ? undefined : "true"}>
            {log.isFiltering
              ? log.lines.map((line: LogLine): JSX.Element => <LogLineRow key={line.number} line={line} />)
              : log.sections.map((section: LogSection): JSX.Element => (
                <LogSectionBlock key={`${section.lines[0].number}-${allOpen}`} section={section} isOpen={allOpen} />
              ))}
          </div>
        )}
      {log.isCut
        ? <p className={styles.note}>마지막 {MAX_SHOWN_LINES}줄만 보여요. 앞부분은 찾기로 좁히거나 다운로드해서 보세요.</p>
        : null}
    </Section>
  );
}
