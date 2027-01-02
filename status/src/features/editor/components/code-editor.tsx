import type { ReactNode, JSX } from "react";

import { Button } from "@/components/ui/button";
import { type CodeEditorControls, type CodeEditorInput, useCodeEditor } from "@/features/editor/hooks/use-code-editor";
import type { LineHistoryView } from "@/features/editor/types";
import type { LineStamp } from "@/features/editor/utils/line-history";
import { getErrorMessage } from "@/lib/error-message";
import { getRangeLabel, type LineRange } from "@/utils/line-range";
import { getFullTimeText } from "@/utils/time";
import styles from "./code-editor.module.css";
import "@fontsource/jetbrains-mono/latin-400.css";

export interface CodeEditorProps extends CodeEditorInput {
  canAsk: boolean;
  onAsk: (range: LineRange) => void;
  onToggleHistory: () => void;
  children: ReactNode;
}

export function CodeEditor({ canAsk, onAsk, onToggleHistory, children, ...input }: CodeEditorProps): JSX.Element {
  const editor: CodeEditorControls = useCodeEditor(input);
  return (
    <div>
      <div id={editor.hintId} className={styles.notes}>
        {children}
      </div>
      <details className={styles.keys}>
        <summary>키보드로 쓰는 법</summary>
        <p id={editor.keysId} className={styles.hint}>
          {!input.isReadOnly ? (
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
      <p className="sr-only" role="status">
        {editor.isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}
      </p>
      {input.lineHistory.status !== "unavailable" ? <LineHistoryToggle history={input.lineHistory} onToggle={onToggleHistory} /> : <></>}
      {canAsk ? (
        <p className={styles.ask}>
          <Button ref={editor.askRef} onClick={(): void => onAsk(editor.selectedRange)}>
            Claude 에게 {getRangeLabel(editor.selectedRange)} 수정 요청
          </Button>
          <span>
            맡길 줄을 끌어서 고른 뒤 눌러요.
            <span className="sr-only"> 키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로 와요.</span>
          </span>
        </p>
      ) : (
        <></>
      )}
      <div ref={editor.frameRef} className={styles.frame} onKeyDown={editor.checkLeaveKey} onBlur={editor.stopLeaving} />
      {input.lineHistory.status === "success" && input.lineHistory.ranges.length > 0 ? <LineStampDetail line={editor.cursor.line} stamp={editor.lineStamp} /> : <></>}
      <p className={styles.status}>
        <span>
          줄 <span className="data">{editor.cursor.line}</span>, 칸 <span className="data">{editor.cursor.column}</span>
        </span>
        <span>{editor.languageLabel}</span>
        {input.isReadOnly ? <span>읽기 전용</span> : <></>}
      </p>
    </div>
  );
}

function LineHistoryToggle({ history, onToggle }: { history: LineHistoryView; onToggle: () => void }): JSX.Element {
  return (
    <div className={styles.history}>
      <label>
        <input type="checkbox" checked={history.status !== "off"} onChange={onToggle} />
        줄마다 고친 때 보기
      </label>
      {history.status === "error" ? (
        <p role="alert">
          줄마다 고친 때를 읽지 못했어요. {getErrorMessage(history.error)} <Button onClick={history.onRetry}>다시 읽기</Button>
        </p>
      ) : (
        <></>
      )}
      {history.status === "pending" ? <p role="status">고친 때를 읽는 중이에요.</p> : <></>}
      {history.status === "success" ? (
        <p role="status">
          {history.ranges.length === 0 ? "이 파일에서는 고친 기록을 찾지 못했어요." : "줄 번호 왼쪽이 마지막으로 고친 날짜예요. 짙을수록 최근이고, 날짜를 누르면 아래에 자세히 나와요."}
        </p>
      ) : (
        <></>
      )}
    </div>
  );
}

function LineStampDetail({ line, stamp }: { line: number; stamp: LineStamp }): JSX.Element {
  const lineNumber: JSX.Element = <span className="data">{line}</span>;
  if (stamp === "no-record") {
    return (
      <div className={styles.stamp}>
        <span>{lineNumber}번째 줄에는 고친 기록이 없어요.</span>
      </div>
    );
  }
  if (stamp === "editing") {
    return (
      <div className={styles.stamp}>
        <span>{lineNumber}번째 줄은 지금 고치는 중이에요. 아직 올리지 않아서 기록이 없어요.</span>
      </div>
    );
  }
  return (
    <div className={styles.stamp}>
      <span>
        {lineNumber}번째 줄을 마지막으로 고친 때{" "}
        <time className="data" dateTime={stamp.committedAt}>
          {getFullTimeText(stamp.committedAt)}
        </time>
      </span>
      <span>고친 사람 {stamp.author === "" ? "알 수 없음" : <span className="data">{stamp.author}</span>}</span>
      <span>한 일 {stamp.title === "" ? "적혀 있지 않음" : <span className="data">{stamp.title}</span>}</span>
      <a href={stamp.url} target="_blank" rel="noopener noreferrer">
        GitHub 에서 이 고침 보기(새 탭)
      </a>
    </div>
  );
}
