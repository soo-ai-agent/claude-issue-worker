import { type ChangeEvent, type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { type ClaudeLogView, useClaudeLog } from "@/features/logs/hooks/use-claude-log";
import type { ClaudeLogBody } from "@/features/logs/types/claude-log-body";
import type { LogFile } from "@/types/log-file";
import styles from "@/features/logs/components/logs.module.css";
import { LogDownloadButton } from "./log-download-button";
import { LogWrapToggle } from "./log-wrap-toggle";

const MAX_SHOWN_ENTRIES: number = 500;

interface ClaudeLogProps {
  readonly file: LogFile;
  readonly renderBody: (body: ClaudeLogBody) => JSX.Element;
}

export function ClaudeLog({ file, renderBody }: ClaudeLogProps): JSX.Element {
  const log: ClaudeLogView = useClaudeLog(file);
  const [compact, setCompact] = useState<boolean>(true);
  const [wrap, setWrap] = useState<boolean>(false);

  function handleCompactChange(event: ChangeEvent<HTMLInputElement>): void {
    setCompact(event.target.checked);
  }

  if (log.status === "pending") {
    return <QueryLoading />;
  }
  if (log.status === "error") {
    return <QueryErrorNotice error={log.error} />;
  }
  return (
    <Section title="Claude 대화" hideTitle card={false}>
      <div className={styles.tools}>
        <label className={styles.toggle}>
          <input type="checkbox" checked={compact} onChange={handleCompactChange} />
          도구 결과 접기
        </label>
        <LogWrapToggle wrap={wrap} onChange={setWrap} />
        <LogDownloadButton name={`${file.role}-${file.runId}-${file.attempt}.jsonl`} text={log.text} isTool />
      </div>
      {renderBody({ text: log.text, limit: MAX_SHOWN_ENTRIES, compact: compact, wrap: wrap })}
    </Section>
  );
}
