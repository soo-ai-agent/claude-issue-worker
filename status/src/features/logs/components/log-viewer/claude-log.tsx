// 「Claude 대화」 탭. Claude 와 주고받은 기록(.jsonl)을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import styles from "@/features/logs/components/logs.module.css";
import { LogBody } from "@/features/workspace/components/full-log-view";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import { LogDownloadButton } from "./log-download-button";
import { LogWrapToggle } from "./log-wrap-toggle";
import type { LogFile } from "@/types/shared";

const MAX_SHOWN_ENTRIES = 500;

export function ClaudeLog({ file }: { file: LogFile }) {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "jsonl")));
  const [compact, setCompact] = useState(true);
  const [wrap, setWrap] = useState(false);

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  return (
    <Section title="Claude 대화" hideTitle card={false}>
      <div className={styles.tools}>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={compact}
            onChange={(event) => setCompact(event.target.checked)}
          />
          도구 결과 접기
        </label>
        <LogWrapToggle wrap={wrap} onChange={setWrap} />
        <LogDownloadButton
          name={`${file.role}-${file.runId}-${file.attempt}.jsonl`}
          text={textQuery.data}
          isTool
        />
      </div>
      <LogBody text={textQuery.data} limit={MAX_SHOWN_ENTRIES} compact={compact} wrap={wrap} />
    </Section>
  );
}
