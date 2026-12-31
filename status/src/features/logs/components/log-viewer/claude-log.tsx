import { type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import styles from "@/features/logs/components/logs.module.css";
import { LogBody } from "@/features/logs/components/log-viewer/full-log-view";
import { getLogFilePath } from "@/lib/github/logs";
import { getRunKey } from "@/utils/log-file";
import { LogDownloadButton } from "./log-download-button";
import { LogToggle } from "./log-toggle";
import type { LogFile } from "@/types/log-file";
import { useGetLogText } from "@/hooks/use-get-log-text";

const MAX_SHOWN_ENTRIES: number = 500;

export function ClaudeLog({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "jsonl"));
  const [isCompact, setIsCompact] = useState<boolean>(true);
  const [isWrapped, setIsWrapped] = useState<boolean>(false);

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  return (
    <Section title="Claude 대화" hideTitle card={false}>
      <div className={styles.tools}>
        <LogToggle label="도구 결과 접기" isOn={isCompact} onChange={setIsCompact} />
        <LogToggle label="긴 줄 펼치기" isOn={isWrapped} onChange={setIsWrapped} />
        <LogDownloadButton name={`${file.role}-${getRunKey(file)}.jsonl`} text={textQuery.data} isTool />
      </div>
      <LogBody text={textQuery.data} limit={MAX_SHOWN_ENTRIES} compact={isCompact} wrap={isWrapped} />
    </Section>
  );
}
