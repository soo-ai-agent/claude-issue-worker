import type { ReactNode, JSX } from "react";

import { Button } from "@/components/ui/button";
import { type CodeEditorInput, useCodeEditor } from "@/features/editor/hooks/use-code-editor";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { getErrorMessage } from "@/lib/error-message";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import styles from "./code-editor.module.css";
import baseStyles from "@/components/ui/base.module.css";
import "@fontsource/jetbrains-mono/latin-400.css";

export interface CodeEditorProps extends CodeEditorInput {
  canAsk: boolean;
  onAsk: (range: LineRange) => void;
  children: ReactNode;
}

export function CodeEditor({ canAsk, onAsk, children, ...input }: CodeEditorProps): JSX.Element {
  const editor = useCodeEditor(input);
  return (
    <div>
      <div id={editor.hintId} className={styles.notes}>
        {children}
      </div>
      <details className={styles.keys}>
        <summary>키보드로 쓰는 법</summary>
        <p id={editor.keysId} className={styles.hint}>
          {!input.readOnly ? (
            <>
              <kbd>Tab</kbd> 키는 들여쓰기예요. 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누르고 2초 안에 <kbd>Tab</kbd> 을 눌러 주세요. 글을 골랐거나 찾기 칸이 열려 있으면 <kbd>Esc</kbd> 를 한 번 더
              눌러요.{" "}
            </>
          ) : (
            <></>
          )}
          글을 찾으려면 편집 칸에서 <kbd>Ctrl</kbd>+<kbd>F</kbd>(맥은 <kbd>⌘</kbd>+<kbd>F</kbd>)를 눌러요.
        </p>
      </details>
      <p className={baseStyles.srOnly} role="status">
        {editor.isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}
      </p>
      {input.lineHistory !== null ? <LineHistoryToggle history={input.lineHistory} /> : <></>}
      {canAsk ? (
        <p className={styles.ask}>
          <Button ref={editor.askRef} onClick={(): void => onAsk(editor.selectedRange)}>
            Claude 에게 {getRangeLabel(editor.selectedRange)} 수정 요청
          </Button>
          <span>
            맡길 줄을 끌어서 고른 뒤 눌러요.
            <span className={baseStyles.srOnly}> 키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로 와요.</span>
          </span>
        </p>
      ) : (
        <></>
      )}
      <div ref={editor.frameRef} className={styles.frame} onKeyDown={editor.checkLeaveKey} onBlur={editor.stopLeaving} />
      <p className={styles.status}>
        <span>
          줄 <span className={baseStyles.data}>{editor.cursor.line}</span>, 칸 <span className={baseStyles.data}>{editor.cursor.column}</span>
        </span>
        <span>{editor.languageLabel}</span>
        {input.readOnly ? <span>읽기 전용</span> : <></>}
      </p>
    </div>
  );
}

function LineHistoryToggle({ history }: { history: LineHistoryView }): JSX.Element {
  return (
    <div className={styles.history}>
      <label>
        <input type="checkbox" checked={history.isOn} onChange={history.onToggle} />
        줄마다 고친 때 보기
      </label>
      {history.isOn && history.error !== null ? (
        <p role="alert">
          줄마다 고친 때를 읽지 못했어요. {getErrorMessage(history.error)} <Button onClick={history.onRetry}>다시 읽기</Button>
        </p>
      ) : (
        <></>
      )}
      {history.isOn && history.error === null ? <p role="status">{getHistoryStatusText(history.ranges)}</p> : <></>}
    </div>
  );
}

function getHistoryStatusText(ranges: readonly LineHistoryRange[] | undefined): string {
  if (ranges === undefined) {
    return "고친 때를 읽는 중이에요.";
  }
  if (ranges.length === 0) {
    return "이 파일에서는 고친 기록을 찾지 못했어요.";
  }
  return "줄 번호 왼쪽이 마지막으로 고친 날짜예요. 짙을수록 최근이고, 날짜를 누르면 아래에 자세히 나와요.";
}
