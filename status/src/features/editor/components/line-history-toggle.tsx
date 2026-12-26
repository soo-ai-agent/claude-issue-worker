import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { getErrorMessage } from "@/lib/error-message";
import styles from "./code-editor.module.css";

function getStatusText(ranges: readonly LineHistoryRange[] | undefined): string {
  if (ranges === undefined) {
    return "고친 때를 읽는 중이에요.";
  }
  if (ranges.length === 0) {
    return "이 파일에서는 고친 기록을 찾지 못했어요.";
  }
  return "줄 번호 왼쪽이 마지막으로 고친 날짜예요. 짙을수록 최근이고, 날짜를 누르면 아래에 자세히 나와요.";
}

export function LineHistoryToggle({history}: { history: LineHistoryView }): JSX.Element {
  return (
    <div className={styles.history}>
      <label>
        <input type="checkbox" checked={history.isOn} onChange={history.onToggle} />
        줄마다 고친 때 보기
      </label>
      {history.isOn && history.error !== null
        ? (
          <p role="alert">
            줄마다 고친 때를 읽지 못했어요. {getErrorMessage(history.error)}{" "}
            <Button onClick={history.onRetry}>다시 읽기</Button>
          </p>
        )
        : <></>}
      {history.isOn && history.error === null
        ? <p role="status">{getStatusText(history.ranges)}</p>
        : <></>}
    </div>
  );
}
