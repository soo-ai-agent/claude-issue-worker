import { type JSX, type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

import { type LineRange, rangeLabel } from "@/features/dashboard/utils/code-request";
import { rangeOfSelection, selectionOfRange } from "@/features/editor/utils/selection";
import styles from "@styles/features/editor/components/code-editor.module.css";

interface CodeEditorProps {
  // 화면 낭독기가 읽을 이름. 예: "src/cart.js 코드"
  readonly label: string;
  readonly value: string;
  // Tab 을 누르면 넣을 들여쓰기(탭 하나 또는 빈칸 둘)
  readonly indent: string;
  readonly onChange: (value: string) => void;
  // 고칠 수 없는 파일이나 커밋을 올리는 동안 true. 같은 칸을 읽기만 하게 보여 준다. 까닭은 children 으로 알린다
  readonly readOnly: boolean;
  // 줄 번호 옆에 초록 줄로 표시할 줄(이 이슈에서 바뀐 줄)
  readonly markedLines: ReadonlySet<number>;
  // 줄 번호를 짙게 칠할 줄(주소가 가리키는 줄). jumpKey 가 바뀔 때마다 그 줄로 화면을 옮긴다
  readonly picked: LineRange | null;
  readonly jumpKey: string | undefined;
  // 고른 줄로 Claude 에게 요청하기. 요청할 수 없으면 null 이고 버튼을 그리지 않는다
  readonly onAsk: ((range: LineRange) => void) | null;
  // 편집 칸 위의 안내(읽기 전용인 까닭 등). 편집 칸의 설명으로도 읽힌다
  readonly children?: ReactNode;
}

// 고른 자리의 글을 바꾼다. execCommand 는 브라우저의 되돌리기(Ctrl+Z)에 남는다. 없는 브라우저에서는 setRangeText 로 바꾼다
function replaceSelection(field: HTMLTextAreaElement, text: string): void {
  if (!document.execCommand?.("insertText", false, text)) {
    field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

/**
 * 줄 번호가 붙은 편집 칸입니다. 파일을 보는 것과 고치는 것이 이 칸 하나예요. 고칠 수 없을 때는 같은 칸이 읽기 전용이 돼요.
 * 새 라이브러리 없이 textarea 하나로 그려요. 긴 줄은 꺾지 않고 칸 안에서 옆으로 밀어요(줄 번호가 어긋나지 않게).
 *
 * Tab 은 들여쓰기입니다. 키보드로 칸에서 나가려면 Esc 를 누른 뒤 Tab 을 눌러요(Shift+Tab 은 늘 앞 칸으로 가요).
 * 글을 고른 뒤 Shift+Tab 을 누르면 바로 앞의 「Claude 에게 요청하기」 버튼이에요.
 *
 * ponytail: 문법 색칠, 찾기, 여러 커서는 없다. 필요해지면 CodeMirror 6 를 이 컴포넌트 안에서만 갈아 끼운다
 */
export function CodeEditor({ label, value, indent, onChange, readOnly, markedLines, picked, jumpKey, onAsk, children }: CodeEditorProps): JSX.Element {
  const hintId: string = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLPreElement>(null);
  const askRef = useRef<HTMLButtonElement>(null);
  // Esc 를 누른 바로 뒤. 이때의 Tab 은 들여쓰기가 아니라 다음 칸으로 가기다
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  // 요청 버튼이 맡길 줄. 편집 칸에서 고른 글이 걸친 줄이거나, 주소가 가리키는 줄이다
  const [selected, setSelected] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const lineCount: number = useMemo(() => value.split("\n").length, [value]);
  const numbers: JSX.Element[] = useMemo(() => Array.from({ length: lineCount }, (_, index: number) => (
    <span
      key={index}
      data-line={index + 1}
      data-mark={markedLines.has(index + 1) ? "" : undefined}
      data-picked={picked !== null && index + 1 >= picked.start && index + 1 <= picked.end ? "" : undefined}
    >
      {index + 1}
    </span>
  )), [lineCount, markedLines, picked]);

  function readSelection(): void {
    const field: HTMLTextAreaElement | null = fieldRef.current;
    if (field === null) {
      return;
    }
    const range: LineRange = rangeOfSelection(field.value, field.selectionStart, field.selectionEnd);
    // 커서만 옮겨도 불린다. 줄이 그대로면 다시 그리지 않는다
    if (range.start !== selected.start || range.end !== selected.end) {
      setSelected(range);
    }
  }

  const pickedStart: number | undefined = picked?.start;
  const pickedEnd: number | undefined = picked?.end;
  useEffect(() => {
    const field: HTMLTextAreaElement | null = fieldRef.current;
    if (jumpKey === undefined || field === null) {
      return;
    }
    const range: [number, number] | null = pickedStart === undefined || pickedEnd === undefined
      ? null
      : selectionOfRange(field.value, { start: pickedStart, end: pickedEnd });
    if (range === null) {
      field.scrollIntoView({ block: "start" });
      return;
    }
    // 편집 칸의 글은 고르지 않는다. 고른 채로 글자를 누르면 그 줄들이 지워진다. 포커스는 요청 버튼에, 버튼이 없으면 그 줄 머리의 커서에 둔다
    if (askRef.current === null) {
      field.focus({ preventScroll: true });
      field.setSelectionRange(range[0], range[0]);
    } else {
      askRef.current.focus({ preventScroll: true });
    }
    setSelected({ start: pickedStart ?? 1, end: pickedEnd ?? 1 });
    gutterRef.current?.querySelector(`[data-line="${pickedStart}"]`)?.scrollIntoView({ block: "center" });
  }, [jumpKey, pickedStart, pickedEnd]);

  function indentByTab(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Escape") {
      setIsLeaving(true);
      return;
    }
    if (readOnly || event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || isLeaving) {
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
      <div id={hintId} className={styles.notes}>
        {children}
        {readOnly ? null : (
          <p className={styles.hint}>
            <kbd>Tab</kbd> 키는 들여쓰기예요. 키보드로 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누른 뒤 <kbd>Tab</kbd> 을 눌러 주세요.
          </p>
        )}
      </div>
      <p className="sr-only" role="status">{isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}</p>
      {onAsk === null ? null : (
        // 긴 파일을 내려 읽는 동안에도 따라온다. 편집 칸 바로 앞이라 Shift+Tab 한 번으로 닿는다
        <p className={styles.ask}>
          <button ref={askRef} type="button" onClick={(): void => onAsk(selected)}>
            {rangeLabel(selected)}을 Claude 에게 고쳐 달라고 요청하기
          </button>
          <span>
            맡길 곳의 글을 끌어서 고른 뒤 눌러 주세요.
            <span className="sr-only"> 키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로 와요.</span>
          </span>
        </p>
      )}
      <div className={styles.frame}>
        <pre ref={gutterRef} className={styles.gutter} aria-hidden="true">{numbers}</pre>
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
          readOnly={readOnly}
          onChange={(event): void => onChange(event.target.value)}
          onSelect={readSelection}
          onKeyDown={indentByTab}
          onBlur={(): void => setIsLeaving(false)}
        />
      </div>
    </div>
  );
}
