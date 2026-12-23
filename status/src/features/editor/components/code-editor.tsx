import { type JSX, type KeyboardEvent, useId, useMemo, useRef, useState } from "react";

import styles from "@styles/features/editor/components/code-editor.module.css";

interface CodeEditorProps {
  // 화면 낭독기가 읽을 이름. 예: "src/cart.js 고치기"
  readonly label: string;
  readonly value: string;
  // Tab 을 누르면 넣을 들여쓰기(탭 하나 또는 빈칸 둘)
  readonly indent: string;
  readonly onChange: (value: string) => void;
  // 커밋을 올리는 동안 true. 그 사이 친 글은 커밋에 실리지 않으므로 칸을 잠근다
  readonly isLocked?: boolean;
}

// 고른 자리의 글을 바꾼다. execCommand 는 브라우저의 되돌리기(Ctrl+Z)에 남는다. 없는 브라우저에서는 setRangeText 로 바꾼다
function replaceSelection(field: HTMLTextAreaElement, text: string): void {
  if (!document.execCommand?.("insertText", false, text)) {
    field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

/**
 * 줄 번호가 붙은 편집 칸입니다. 새 라이브러리 없이 textarea 하나로 그려요. 긴 줄은 꺾지 않고 칸 안에서 옆으로 밀어요(줄 번호가 어긋나지 않게).
 *
 * Tab 은 들여쓰기입니다. 키보드로 칸에서 나가려면 Esc 를 누른 뒤 Tab 을 눌러요(Shift+Tab 은 늘 앞 칸으로 가요).
 *
 * ponytail: 문법 색칠, 찾기, 여러 커서는 없다. 필요해지면 CodeMirror 6 를 이 컴포넌트 안에서만 갈아 끼운다
 */
export function CodeEditor({ label, value, indent, onChange, isLocked = false }: CodeEditorProps): JSX.Element {
  const hintId: string = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  // Esc 를 누른 바로 뒤. 이때의 Tab 은 들여쓰기가 아니라 다음 칸으로 가기다
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  const lineCount: number = useMemo(() => value.split("\n").length, [value]);
  const numbers: string = useMemo(() => Array.from({ length: lineCount }, (_, index: number) => index + 1).join("\n"), [lineCount]);

  function indentByTab(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Escape") {
      setIsLeaving(true);
      return;
    }
    if (isLocked || event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || isLeaving) {
      // Shift 만 누른 것으로는 풀지 않는다(Esc 뒤 Shift+Tab)
      setIsLeaving(isLeaving && (event.key === "Tab" || event.key === "Shift"));
      return;
    }
    event.preventDefault();
    const field: HTMLTextAreaElement = event.currentTarget;
    const picked: string = field.value.slice(field.selectionStart, field.selectionEnd);
    if (!picked.includes("\n")) {
      replaceSelection(field, indent);
      return;
    }
    // 여러 줄을 골랐으면 고른 글을 지우지 않고 그 줄들을 한 칸씩 들인다
    const start: number = field.value.lastIndexOf("\n", field.selectionStart - 1) + 1;
    const end: number = field.selectionEnd;
    field.setSelectionRange(start, end);
    const block: string = field.value.slice(start, end).replace(/^/gm, indent);
    replaceSelection(field, block);
    field.setSelectionRange(start, start + block.length);
  }

  return (
    <div className={styles.editor}>
      <p id={hintId} className={styles.hint}>
        <kbd>Tab</kbd> 키는 들여쓰기예요. 키보드로 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누른 뒤 <kbd>Tab</kbd> 을 눌러 주세요.
      </p>
      <p className="sr-only" role="status">{isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}</p>
      <p className={isLocked ? styles.locked : "sr-only"} role="status">{isLocked ? "커밋을 올리는 중이라 잠시 고칠 수 없어요. 다 올라가면 다시 고칠 수 있어요." : ""}</p>
      <div className={styles.frame}>
        <pre className={styles.gutter} aria-hidden="true">{numbers}</pre>
        <textarea
          ref={fieldRef}
          className={styles.field}
          aria-label={label}
          aria-describedby={hintId}
          rows={lineCount}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          value={value}
          readOnly={isLocked}
          onChange={(event): void => onChange(event.target.value)}
          onKeyDown={indentByTab}
          onBlur={(): void => setIsLeaving(false)}
        />
      </div>
    </div>
  );
}
