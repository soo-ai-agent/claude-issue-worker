import type { JSX, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { LineHistoryToggle } from "@/features/editor/components/line-history-toggle";
import { type CodeEditorInput, type CodeEditorView, useCodeEditor } from "@/features/editor/hooks/use-code-editor";
import { type LineRange, rangeLabel } from "@/utils/line-range";
import styles from "./code-editor.module.css";
// 편집 칸의 글꼴(라틴 글자, 굵기 400 하나). 이 화면의 파일 묶음에 함께 실어, 바깥 서버에서 받지 않는다
import "@fontsource/jetbrains-mono/latin-400.css";

export interface CodeEditorProps extends CodeEditorInput {
  // 고른 줄로 Claude 에게 요청하기. 요청할 수 없으면 null 이고 버튼을 그리지 않는다
  readonly onAsk: ((range: LineRange) => void) | null;
  // 편집 칸 위의 안내(읽기 전용인 까닭 등). 편집 칸의 설명으로도 읽힌다
  readonly children?: ReactNode;
}

/**
 * 줄 번호가 붙은 편집 칸입니다. 파일을 보는 것과 고치는 것이 이 칸 하나예요. 고칠 수 없을 때는 같은 칸이 읽기 전용이 돼요.
 * CodeMirror 6 으로 그려요: 문법 색칠, 지금 줄 강조, 짝 괄호, 찾기(Ctrl/Cmd+F), 되돌리기가 돼요. 긴 줄은 꺾지 않고 칸 안에서 옆으로 밀어요.
 * 이 파일은 CodeMirror 를 함께 싣고 있어서, 쓰는 화면이 lazy 로 불러요.
 *
 * Tab 은 들여쓰기입니다. 키보드로 칸에서 나가려면 Esc 를 누른 뒤 2초 안에 Tab 을 눌러요(CodeMirror 의 길). Shift+Tab 은 늘 앞 칸으로 가요.
 * 글을 고른 뒤 Shift+Tab 을 누르면 바로 앞의 「Claude 에게 요청하기」 버튼이에요.
 *
 * ponytail: 자동 완성, 접기, 여러 커서 단축키 안내는 없다. Shift+Tab 은 내어쓰기로 쓰지 않는다(고른 글을 둔 채 요청 버튼으로 가는 길이라서. 내어쓰기는 Ctrl/Cmd+[ )
 */
export function CodeEditor({onAsk, children, ...input}: CodeEditorProps): JSX.Element {
  const editor: CodeEditorView = useCodeEditor(input);
  return (
    <div>
      <div id={editor.hintId} className={styles.notes}>
        {children}
      </div>
      {/* 늘 보일 필요는 없어 접어 둔다. 접혀 있어도 편집 칸의 설명(aria-describedby)으로는 읽힌다 */}
      <details className={styles.keys}>
        <summary>키보드로 쓰는 법</summary>
        <p id={editor.keysId} className={styles.hint}>
          {input.readOnly ? <></> : (
            <>
              <kbd>Tab</kbd> 키는 들여쓰기예요. 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누르고 2초 안에 <kbd>Tab</kbd> 을 눌러 주세요.
              글을 골랐거나 찾기 칸이 열려 있으면 <kbd>Esc</kbd> 를 한 번 더 눌러요.{" "}
            </>
          )}
          글을 찾으려면 편집 칸에서 <kbd>Ctrl</kbd>+<kbd>F</kbd>(맥은 <kbd>⌘</kbd>+<kbd>F</kbd>)를 눌러요.
        </p>
      </details>
      <p className="sr-only" role="status">{editor.isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}</p>
      {input.lineHistory === null ? <></> : <LineHistoryToggle history={input.lineHistory} />}
      {onAsk === null ? <></> : (
        // 편집 칸 바로 앞이라 Shift+Tab 한 번으로 닿는다
        <p className={styles.ask}>
          <Button ref={editor.askRef} onClick={(): void => onAsk(editor.selected)}>
            Claude 에게 {rangeLabel(editor.selected)} 수정 요청
          </Button>
          <span>
            맡길 줄을 끌어서 고른 뒤 눌러요.
            <span className="sr-only"> 키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로 와요.</span>
          </span>
        </p>
      )}
      <div ref={editor.frameRef} className={styles.frame} onKeyDown={editor.announceLeaving} onBlur={editor.stopLeaving} />
      {/* 젯브레인의 아래쪽 상태 줄처럼 커서 자리와 언어를 적는다. 커서를 옮길 때마다 바뀌므로 낭독기에 알리지는 않는다 */}
      <p className={styles.status}>
        <span>줄 <span className="data">{editor.cursor.line}</span>, 칸 <span className="data">{editor.cursor.column}</span></span>
        <span>{editor.languageLabel}</span>
        {input.readOnly ? <span>읽기 전용</span> : <></>}
      </p>
    </div>
  );
}
