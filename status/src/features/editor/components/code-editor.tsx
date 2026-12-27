import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { LineHistoryToggle } from "@/features/editor/components/line-history-toggle";
import { type CodeEditorInput, useCodeEditor } from "@/features/editor/hooks/use-code-editor";
import { type LineRange, getRangeLabel } from "@/utils/line-range";
import styles from "./code-editor.module.css";
import "@fontsource/jetbrains-mono/latin-400.css";

export interface CodeEditorProps extends CodeEditorInput {
  onAsk: ((range: LineRange) => void) | null;
  children?: ReactNode;
}

export function CodeEditor({ onAsk, children, ...input }: CodeEditorProps) {
  const editor = useCodeEditor(input);
  return (
    <div>
      <div id={editor.hintId} className={styles.notes}>
        {children}
      </div>
      <details className={styles.keys}>
        <summary>키보드로 쓰는 법</summary>
        <p id={editor.keysId} className={styles.hint}>
          {input.readOnly ? null : (
            <>
              <kbd>Tab</kbd> 키는 들여쓰기예요. 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누르고 2초 안에{" "}
              <kbd>Tab</kbd> 을 눌러 주세요. 글을 골랐거나 찾기 칸이 열려 있으면 <kbd>Esc</kbd> 를
              한 번 더 눌러요.{" "}
            </>
          )}
          글을 찾으려면 편집 칸에서 <kbd>Ctrl</kbd>+<kbd>F</kbd>(맥은 <kbd>⌘</kbd>+<kbd>F</kbd>)를
          눌러요.
        </p>
      </details>
      <p className="sr-only" role="status">
        {editor.isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}
      </p>
      {input.lineHistory === null ? null : <LineHistoryToggle history={input.lineHistory} />}
      {onAsk === null ? null : (
        <p className={styles.ask}>
          <Button ref={editor.askRef} onClick={() => onAsk(editor.selectedRange)}>
            Claude 에게 {getRangeLabel(editor.selectedRange)} 수정 요청
          </Button>
          <span>
            맡길 줄을 끌어서 고른 뒤 눌러요.
            <span className="sr-only">
              {" "}
              키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로
              와요.
            </span>
          </span>
        </p>
      )}
      <div
        ref={editor.frameRef}
        className={styles.frame}
        onKeyDown={editor.announceLeaving}
        onBlur={editor.stopLeaving}
      />
      <p className={styles.status}>
        <span>
          줄 <span className="data">{editor.cursor.line}</span>, 칸{" "}
          <span className="data">{editor.cursor.column}</span>
        </span>
        <span>{editor.languageLabel}</span>
        {input.readOnly && <span>읽기 전용</span>}
      </p>
    </div>
  );
}
