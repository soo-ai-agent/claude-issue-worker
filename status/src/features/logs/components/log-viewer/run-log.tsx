import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { getRunUrl } from "@/config/dashboard";
import { MAX_SHOWN_LINES, useRunLog } from "@/features/logs/hooks/use-run-log";
import type { LogFile } from "@/types/log-file";
import styles from "@/features/logs/components/logs.module.css";
import { LogDownloadButton } from "./log-download-button";
import { LogLineRow } from "./log-line-row";
import { LogSectionBlock } from "./log-section-block";
import { RunLogTools } from "./run-log-tools";

export function RunLog({ file }: { file: LogFile }) {
  const log = useRunLog(file);
  const [wrap, setWrap] = useState(false);
  const [allOpen, setAllOpen] = useState(true);

  if (log.status === "pending") {
    return <QueryLoading />;
  }
  if (log.status === "error") {
    return <QueryErrorNotice error={log.error} />;
  }

  function toggleAllOpen() {
    setAllOpen((previous) => !previous);
  }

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
          <LogDownloadButton
            name={`${file.role}-${file.runId}-${file.attempt}.log`}
            text={log.text}
          />
        </>
      }
    >
      <RunLogTools
        log={log}
        wrap={wrap}
        allOpen={allOpen}
        onWrapChange={setWrap}
        onToggleAllOpen={toggleAllOpen}
      />
      {log.shownCount === 0 ? (
        <EmptyState
          compact
          title="맞는 줄이 없어요."
          description="찾을 말을 바꾸거나 「오류만 보기」를 꺼 보세요."
        />
      ) : (
        <div
          className={styles.lines}
          data-wrap={wrap ? "true" : undefined}
          data-split={log.isFiltering ? undefined : "true"}
        >
          {log.isFiltering
            ? log.lines.map((line) => <LogLineRow key={line.number} line={line} />)
            : log.sections.map((section) => (
                <LogSectionBlock
                  key={`${section.lines[0].number}-${allOpen}`}
                  section={section}
                  isOpen={allOpen}
                />
              ))}
        </div>
      )}
      {log.isCut ? (
        <p className={styles.note}>
          마지막 {MAX_SHOWN_LINES}줄만 보여요. 앞부분은 찾기로 좁히거나 다운로드해서 보세요.
        </p>
      ) : null}
    </Section>
  );
}
