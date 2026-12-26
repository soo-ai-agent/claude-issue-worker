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

// 5MB 대화를 항목마다 그리면 화면이 멈춘다. 마지막 항목만 그린다
const MAX_SHOWN_ENTRIES: number = 500;

interface ClaudeLogProps {
  readonly file: LogFile;
  // 대화 본문을 그리는 함수. 본문은 「대화로 작업」 기능의 컴포넌트라 라우트 화면이 이어 줘요
  readonly renderBody: (body: ClaudeLogBody) => JSX.Element;
}

/** 「Claude 대화」 탭입니다. Claude 를 부른 역할이 남긴 .jsonl 을 보여 줘요. */
export function ClaudeLog({ file, renderBody }: ClaudeLogProps): JSX.Element {
  const log: ClaudeLogView = useClaudeLog(file);
  // 로그 화면은 대화 흐름을 훑는 곳이라 도구 결과를 첫 줄만 보여요. 작업 공간 화면은 그대로 둬요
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
  // 5MB 를 넘어 앞을 잘랐다는 안내는 엔진이 .log 머리말 다음 줄에 적는다(jsonl 에는 JSON 만 둔다)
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
