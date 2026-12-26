import type { JSX } from "react";

import { LogEntryView } from "@/features/workspace/components/log-entry";
import { type LogBodyView, type LogRow, useLogBody } from "@/features/workspace/hooks/use-log-body";
import styles from "./full-log-view.module.css";

interface LogBodyProps {
  // stream-json 원문. 기록이 없으면 null
  readonly text: string | null;
  // 주면 마지막 limit 개 항목만 그린다. 긴 실행의 대화를 한 번에 그리면 탭이 멈춘다
  readonly limit?: number;
  // 도구 결과와 diff 를 첫 줄만 보여 준다. 로그 화면이 켠다
  readonly compact?: boolean;
  // 끄면 긴 줄을 … 로 잘라 한 줄씩 보여 준다. 대화로 작업 화면은 켠 채로 둔다
  readonly wrap?: boolean;
}

/** stream-json 원문을 터미널 모양으로 그립니다. 로그 화면의 「Claude 대화」도 이걸 씁니다. */
export function LogBody({text, limit, compact = false, wrap = true}: LogBodyProps): JSX.Element {
  const body: LogBodyView = useLogBody(text, limit ?? null);
  if (text === null) {
    return <p className={styles.note}>이 차례는 전체 기록이 없어요. 중간에 멈췄거나 기록 기능이 생기기 전에 돈 실행이에요.</p>;
  }
  return (
    <>
      {body.hiddenCount === 0 ? <></> : <p className={styles.note}>앞의 {body.hiddenCount}개 항목은 줄이고 마지막 {limit}개만 보여요. 전체는 다운로드해서 보세요.</p>}
      <div className={styles.terminal} data-wrap={wrap ? undefined : "false"}>
        {body.rows.map((row: LogRow): JSX.Element => <LogEntryView key={row.id} entry={row.entry} compact={compact} />)}
      </div>
    </>
  );
}
