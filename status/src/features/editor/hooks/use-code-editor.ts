import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentMore } from "@codemirror/commands";
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, type Extension, type Line, type SelectionRange, type Transaction } from "@codemirror/state";
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, type KeyBinding, keymap, lineNumbers, type ViewUpdate } from "@codemirror/view";
import { type KeyboardEvent, type RefObject, useEffect, useId, useRef, useState } from "react";

import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { fromOutside, lineMarks, lock, replaceDoc } from "@/features/editor/utils/editor-extensions";
import { LANGUAGE_LOADERS } from "@/features/editor/utils/editor-languages";
import { HIGHLIGHT, PHRASES, THEME } from "@/features/editor/utils/editor-theme";
import { type CodeLanguage, LANGUAGE_LABEL, languageOfPath } from "@/features/editor/utils/language";
import { lineHistoryGutter } from "@/features/editor/utils/line-history-gutter";
import { rangeOfSelection } from "@/features/editor/utils/selection";
import type { LineRange } from "@/utils/line-range";

/** 커서가 있는 자리입니다. 둘 다 1부터 세요. */
export interface Cursor {
  readonly line: number;
  readonly column: number;
}

// Esc 를 누른 뒤 Tab 이 편집 칸에서 나가기로 쓰이는 시간. CodeMirror 가 정한 값(2초)과 같다
const LEAVE_MS: number = 2000;

/** 편집 칸이 받는 값입니다. */
export interface CodeEditorInput {
  // 화면 낭독기가 읽을 이름. 예: "src/cart.js 코드"
  readonly label: string;
  // 파일 경로. 확장자로 색칠할 언어를 고른다
  readonly path: string;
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
  // 줄마다 고친 때 보기. 줄 번호가 올라가 있는 코드와 어긋나는 파일이면 null 이고 버튼을 그리지 않는다
  readonly lineHistory: LineHistoryView | null;
}

export interface CodeEditorView {
  // 편집 칸을 붙일 자리
  readonly frameRef: RefObject<HTMLDivElement | null>;
  // 「Claude 에게 요청하기」 버튼. 가리킨 줄로 옮길 때 포커스를 둔다
  readonly askRef: RefObject<HTMLButtonElement | null>;
  // 편집 칸의 설명(aria-describedby)이 되는 요소의 id
  readonly hintId: string;
  readonly keysId: string;
  // Esc 를 누른 바로 뒤라 Tab 이 다음 칸으로 가는지
  readonly isLeaving: boolean;
  // 요청 버튼이 맡길 줄
  readonly selected: LineRange;
  readonly cursor: Cursor;
  // 색칠하는 언어의 이름. 색칠하지 않으면 「일반 글」
  readonly languageLabel: string;
  readonly announceLeaving: (event: KeyboardEvent<HTMLDivElement>) => void;
  readonly stopLeaving: () => void;
}

/** CodeMirror 편집 칸을 만들고, 받은 값이 바뀔 때마다 편집 칸에 맞춥니다. */
export function useCodeEditor({label, path, value, indent, onChange, readOnly, markedLines, picked, jumpKey, lineHistory}: CodeEditorInput): CodeEditorView {
  const hintId: string = useId();
  const keysId: string = useId();
  const frameRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const viewRef: RefObject<EditorView | null> = useRef<EditorView | null>(null);
  const askRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  // CodeMirror 는 React 밖의 위젯이다. 아래 effect 들은 ref 로 잡은 자리에 위젯을 만들고, React 의 값이 바뀌면 위젯에 알려 맞춘다.
  // 편집 칸은 한 번만 만든다. 그 안에서 부르는 것들은 늘 가장 최근 값을 본다
  const onChangeRef: RefObject<(value: string) => void> = useRef<(value: string) => void>(onChange);
  const valueRef: RefObject<string> = useRef<string>(value);
  // 편집 칸이 마지막으로 올려 보낸 글. 같은 글이 value 로 돌아오면 견줄 것도 없다(긴 파일에서 글자마다 통째로 견주지 않는다)
  const sentRef: RefObject<string> = useRef<string>(value);
  const lockRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const marksRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const languageRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const historyRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const stampsRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  // Esc 를 누른 바로 뒤. 이때의 Tab 은 들여쓰기가 아니라 다음 칸으로 가기다
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  // 요청 버튼이 맡길 줄. 편집 칸에서 고른 글이 걸친 줄이거나, 주소가 가리키는 줄이다
  const [selected, setSelected] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const language: CodeLanguage | null = languageOfPath(path);
  // 색칠할 언어 묶음을 받았는지. 받지 못하면 색칠 없이 보여 준다
  const [isColored, setIsColored] = useState<boolean>(false);

  // 한글처럼 조합해서 넣는 글자를 치는 동안에는 바깥 글로 덮지 않는다(조합이 깨진다). 조합이 끝나면 맞춘다
  function syncValue(): void {
    const view: EditorView | null = viewRef.current;
    if (view !== null && valueRef.current !== sentRef.current && !view.composing) {
      sentRef.current = valueRef.current;
      replaceDoc(view, valueRef.current, historyRef.current);
    }
  }
  const syncRef: RefObject<() => void> = useRef<() => void>(syncValue);
  // 그린 뒤에 가장 최근 값으로 맞춘다. 이 값을 읽는 아래 effect 들보다 먼저 돌게 맨 앞에 둔다
  useEffect((): void => {
    onChangeRef.current = onChange;
    valueRef.current = value;
    syncRef.current = syncValue;
  });

  useEffect((): (() => void) | undefined => {
    const frame: HTMLDivElement | null = frameRef.current;
    if (frame === null) {
      return undefined;
    }
    const insertIndent: KeyBinding = {
      key: "Tab",
      // 읽기 전용이면 Tab 을 잡지 않는다(다음 칸으로 간다). 여러 줄을 골랐으면 고른 글을 지우지 않고 그 줄들을 한 칸씩 들인다
      run: (view: EditorView): boolean => {
        if (view.state.readOnly) {
          return false;
        }
        if (view.state.selection.ranges.some((range: SelectionRange): boolean => !range.empty)) {
          return indentMore(view);
        }
        view.dispatch(view.state.replaceSelection(view.state.facet(indentUnit)), { scrollIntoView: true, userEvent: "input" });
        return true;
      },
    };
    function report(update: ViewUpdate): void {
      if (update.docChanged && !update.transactions.some((transaction: Transaction): boolean => transaction.annotation(fromOutside) === true)) {
        sentRef.current = update.state.doc.toString();
        onChangeRef.current(sentRef.current);
      }
      if (update.docChanged || update.selectionSet) {
        const { from, to, head }: SelectionRange = update.state.selection.main;
        const range: LineRange = rangeOfSelection(update.state.doc, from, to);
        // 커서만 옮겨도 불린다. 줄이 그대로면 다시 그리지 않는다
        setSelected((old: LineRange): LineRange => (old.start === range.start && old.end === range.end ? old : range));
        const line: Line = update.state.doc.lineAt(head);
        setCursor((old: Cursor): Cursor => (old.line === line.number && old.column === head - line.from + 1 ? old : { line: line.number, column: head - line.from + 1 }));
      }
    }
    const view: EditorView = new EditorView({
      parent: frame,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          // 줄 번호보다 앞에 둬야 줄 번호 왼쪽에 그려진다
          stampsRef.current.of([]),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          drawSelection(),
          historyRef.current.of(history()),
          bracketMatching(),
          closeBrackets(),
          indentOnInput(),
          search({ top: true }),
          syntaxHighlighting(HIGHLIGHT),
          THEME,
          EditorState.tabSize.of(2),
          EditorState.phrases.of(PHRASES),
          indentUnit.of(indent),
          keymap.of([insertIndent, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
          EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": `${hintId} ${keysId}` }),
          EditorView.updateListener.of(report),
          // 조합이 끝난 뒤 CodeMirror 가 제 글을 정리할 틈을 주고 맞춘다
          EditorView.domEventHandlers({ compositionend: (): void => { window.setTimeout((): void => syncRef.current(), 100); } }),
          lockRef.current.of(lock(readOnly)),
          marksRef.current.of(lineMarks(markedLines, picked)),
          languageRef.current.of([]),
        ],
      }),
    });
    viewRef.current = view;
    sentRef.current = valueRef.current;
    let isGone: boolean = false;
    if (language !== null) {
      LANGUAGE_LOADERS[language]().then((support: Extension): void => {
        if (!isGone) {
          view.dispatch({ effects: languageRef.current.reconfigure(support) });
          setIsColored(true);
        }
      // ponytail: 언어 묶음을 받지 못하면(배포가 바뀐 직후 등) 알리지 않고 색칠 없이 보여 준다. 고치는 데는 지장이 없다
      }).catch((): void => undefined);
    }
    return (): void => {
      isGone = true;
      view.destroy();
      viewRef.current = null;
    };
    // 편집 칸은 파일마다 한 번 만든다(쓰는 쪽이 key 로 파일을 가른다). 바뀌는 값은 아래 effect 들이 맞춘다.
    // 읽는 값을 의존성에 모두 넣으면 값이 바뀔 때마다 칸을 새로 만들어 커서와 되돌리기 기록을 잃는다. 그래서 비워 둔다
  }, []);

  // 읽기 전용이 바뀔 때도 맞춘다: 잠기는 사이에 친 글을 쓰는 쪽이 버렸으면 편집 칸도 그 글을 버린다
  useEffect(syncValue, [value, readOnly]);

  useEffect((): void => {
    viewRef.current?.dispatch({ effects: lockRef.current.reconfigure(lock(readOnly)) });
  }, [readOnly]);

  const pickedStart: number | undefined = picked?.start;
  const pickedEnd: number | undefined = picked?.end;
  useEffect((): void => {
    viewRef.current?.dispatch({ effects: marksRef.current.reconfigure(lineMarks(markedLines, picked)) });
  }, [markedLines, pickedStart, pickedEnd]);

  const stampRanges: readonly LineHistoryRange[] | undefined = lineHistory !== null && lineHistory.isOn ? lineHistory.ranges : undefined;
  const stampOriginal: string = lineHistory?.original ?? "";
  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: stampsRef.current.reconfigure(stampRanges === undefined || stampRanges.length === 0 ? [] : lineHistoryGutter(stampOriginal, stampRanges)),
    });
  }, [stampRanges, stampOriginal]);

  useEffect((): void => {
    const view: EditorView | null = viewRef.current;
    if (jumpKey === undefined || view === null) {
      return;
    }
    if (pickedStart === undefined || pickedEnd === undefined || pickedEnd > view.state.doc.lines) {
      frameRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    const head: number = view.state.doc.line(pickedStart).from;
    // 편집 칸의 글은 고르지 않는다. 고른 채로 글자를 누르면 그 줄들이 지워진다. 포커스는 요청 버튼에, 버튼이 없으면 그 줄 머리의 커서에 둔다
    if (askRef.current === null) {
      view.focus();
      view.dispatch({ selection: { anchor: head }, effects: EditorView.scrollIntoView(head, { y: "center" }) });
    } else {
      askRef.current.focus({ preventScroll: true });
      view.dispatch({ effects: EditorView.scrollIntoView(head, { y: "center" }) });
    }
    setSelected({ start: pickedStart, end: pickedEnd });
  }, [jumpKey, pickedStart, pickedEnd]);

  useEffect((): (() => void) | undefined => {
    if (!isLeaving) {
      return undefined;
    }
    const timer: number = window.setTimeout((): void => setIsLeaving(false), LEAVE_MS);
    return (): void => window.clearTimeout(timer);
  }, [isLeaving]);

  // CodeMirror 는 Esc 뒤 2초 동안 Tab 을 잡지 않는다. 여기서는 그 사실을 낭독기에 알리기만 한다.
  // Esc 를 CodeMirror 단축키(고른 글 풀기, 찾기 닫기)가 써 버렸으면(defaultPrevented) 나가기가 시작되지 않으므로 알리지 않는다
  function announceLeaving(event: KeyboardEvent<HTMLDivElement>): void {
    const isInText: boolean = event.target instanceof Element && event.target.closest(".cm-content") !== null;
    if (event.key === "Escape") {
      setIsLeaving(isInText && !readOnly && !event.defaultPrevented);
    } else if (event.key !== "Shift") {
      setIsLeaving(false);
    }
  }

  return {
    frameRef: frameRef,
    askRef: askRef,
    hintId: hintId,
    keysId: keysId,
    isLeaving: isLeaving,
    selected: selected,
    cursor: cursor,
    languageLabel: language !== null && isColored ? LANGUAGE_LABEL[language] : "일반 글",
    announceLeaving: announceLeaving,
    stopLeaving: (): void => setIsLeaving(false),
  };
}
