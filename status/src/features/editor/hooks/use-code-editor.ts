import { Compartment, EditorState, type Extension, type SelectionRange } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { type KeyboardEvent, useEffect, useId, useRef, useState, type RefObject } from "react";

import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { hasUserEdit, makeBaseExtensions, makeLineMarks, makeReadOnlyExtension, moveToLine, replaceEditorText } from "@/features/editor/utils/editor-extensions";
import { findLanguage, LANGUAGE_LABEL, loadLanguage, type CodeLanguage } from "@/features/editor/utils/language";
import { makeLineHistoryGutter } from "@/features/editor/utils/line-history-gutter";
import { getCursor, getSelectedRange, isSameCursor, isSameRange, type Cursor } from "@/features/editor/utils/selection";
import type { LineRange } from "@/utils/line-range";

const READ_ONLY_SLOT: Compartment = new Compartment();
const LINE_MARKS_SLOT: Compartment = new Compartment();
const LANGUAGE_SLOT: Compartment = new Compartment();
const LINE_HISTORY_SLOT: Compartment = new Compartment();

export interface CodeEditorInput {
  label: string;
  path: string;
  value: string;
  indent: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  markedLines: Set<number>;
  picked: LineRange | null;
  jumpKey: string | undefined;
  lineHistory: LineHistoryView | null;
}

export function useCodeEditor({ label, path, value, indent, onChange, readOnly, markedLines, picked, jumpKey, lineHistory }: CodeEditorInput) {
  const hintId: string = useId();
  const keysId: string = useId();
  const frameRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const askRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const viewRef: RefObject<EditorView | null> = useRef<EditorView | null>(null);
  const [selectedRange, setSelectedRange] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [isColored, setIsColored] = useState<boolean>(false);
  const language: CodeLanguage | null = findLanguage(path);
  const tabLeave = useTabLeave(readOnly);

  // 편집기는 처음 한 번만 만들어서, 그 안의 함수가 가장 최근 값을 보려면 ref 로 읽어야 한다
  const onChangeRef: RefObject<(value: string) => void> = useRef(onChange);
  const valueRef: RefObject<string> = useRef(value);
  const lastSentTextRef: RefObject<string> = useRef(value);
  useEffect((): void => {
    onChangeRef.current = onChange;
    valueRef.current = value;
  });

  // 한글을 조합하는 동안 글을 덮으면 치던 글자가 깨진다
  function updateEditorText(): void {
    const view: EditorView | null = viewRef.current;
    if (view !== null && valueRef.current !== lastSentTextRef.current && !view.composing) {
      lastSentTextRef.current = valueRef.current;
      replaceEditorText(view, valueRef.current);
    }
  }

  function sendUserEdit(update: ViewUpdate): void {
    if (hasUserEdit(update)) {
      lastSentTextRef.current = update.state.doc.toString();
      onChangeRef.current(lastSentTextRef.current);
    }
  }

  function saveSelection(update: ViewUpdate): void {
    if (update.docChanged || update.selectionSet) {
      const { from, to }: SelectionRange = update.state.selection.main;
      const newRange: LineRange = getSelectedRange(update.state.doc, from, to);
      const newCursor: Cursor = getCursor(update.state);
      setSelectedRange((old: LineRange): LineRange => (isSameRange(old, newRange) ? old : newRange));
      setCursor((old) => (isSameCursor(old, newCursor) ? old : newCursor));
    }
  }

  function makeEditorView(parent: HTMLElement): EditorView {
    return new EditorView({
      parent,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          LINE_HISTORY_SLOT.of([]),
          makeBaseExtensions(indent),
          EditorView.contentAttributes.of({
            "aria-label": label,
            "aria-describedby": `${hintId} ${keysId}`,
          }),
          EditorView.updateListener.of(sendUserEdit),
          EditorView.updateListener.of(saveSelection),
          // 조합이 끝난 바로 뒤에는 CodeMirror 가 글을 정리하고 있어 조금 기다린다
          EditorView.domEventHandlers({
            compositionend: (): void => {
              window.setTimeout(updateEditorText, 100);
            },
          }),
          READ_ONLY_SLOT.of(makeReadOnlyExtension(readOnly)),
          LINE_MARKS_SLOT.of(makeLineMarks(markedLines, picked)),
          LANGUAGE_SLOT.of([]),
        ],
      }),
    });
  }

  async function loadColors(view: EditorView): Promise<void> {
    if (language === null) {
      return;
    }
    try {
      const support: Extension = await loadLanguage(language);
      if (viewRef.current === view) {
        view.dispatch({ effects: LANGUAGE_SLOT.reconfigure(support) });
        setIsColored(true);
      }
    } catch {
      // 색칠 도구를 받지 못해도 글은 고칠 수 있다
    }
  }

  useEffect((): (() => void) | undefined => {
    if (frameRef.current === null) {
      return;
    }
    const view: EditorView = makeEditorView(frameRef.current);
    viewRef.current = view;
    lastSentTextRef.current = valueRef.current;
    void loadColors(view);
    return (): void => {
      view.destroy();
      viewRef.current = null;
    };
    // 의존성에 값을 넣으면 편집 칸을 새로 만들어 커서와 되돌리기 기록을 잃는다
  }, []);

  useEffect(updateEditorText, [value, readOnly]);

  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: READ_ONLY_SLOT.reconfigure(makeReadOnlyExtension(readOnly)),
    });
  }, [readOnly]);

  const pickedStart: number | undefined = picked?.start;
  const pickedEnd: number | undefined = picked?.end;
  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: LINE_MARKS_SLOT.reconfigure(makeLineMarks(markedLines, picked)),
    });
  }, [markedLines, pickedStart, pickedEnd]);

  const historyRanges: LineHistoryRange[] | undefined = lineHistory?.isOn ? lineHistory.ranges : undefined;
  const historyOriginal: string = lineHistory?.original ?? "";
  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: LINE_HISTORY_SLOT.reconfigure(makeLineHistoryGutter(historyOriginal, historyRanges ?? [])),
    });
  }, [historyRanges, historyOriginal]);

  useEffect((): void => {
    const view: EditorView | null = viewRef.current;
    if (jumpKey === undefined || view === null) {
      return;
    }
    if (pickedStart === undefined || pickedEnd === undefined || pickedEnd > view.state.doc.lines) {
      frameRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    moveToLine(view, pickedStart, askRef.current);
    setSelectedRange({ start: pickedStart, end: pickedEnd });
  }, [jumpKey, pickedStart, pickedEnd]);

  return {
    frameRef,
    askRef,
    hintId,
    keysId,
    selectedRange,
    cursor,
    languageLabel: language !== null && isColored ? LANGUAGE_LABEL[language] : "일반 글",
    ...tabLeave,
  };
}

// CodeMirror 가 Esc 뒤에 Tab 을 잡지 않는 시간과 같아야 한다
const LEAVE_MS: number = 2000;

function useTabLeave(readOnly: boolean) {
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  useEffect((): (() => void) | undefined => {
    if (!isLeaving) {
      return;
    }
    const timer: number = window.setTimeout((): void => setIsLeaving(false), LEAVE_MS);
    return (): void => window.clearTimeout(timer);
  }, [isLeaving]);

  function checkLeaveKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      const isInText: boolean = event.target instanceof Element && event.target.closest(".cm-content") !== null;
      setIsLeaving(isInText && !readOnly && !event.defaultPrevented);
    } else if (event.key !== "Shift") {
      setIsLeaving(false);
    }
  }

  return { isLeaving, checkLeaveKey, stopLeaving: (): void => setIsLeaving(false) };
}
