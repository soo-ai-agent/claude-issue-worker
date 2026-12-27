// 편집기(CodeMirror)를 화면에 붙이고, 화면이 넘긴 값(글, 읽기 전용, 표시할 줄)이 바뀌면 편집기에 알린다
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import type { LineHistoryView } from "@/features/editor/types";
import {
  hasUserEdit,
  makeBaseExtensions,
  makeLineMarks,
  makeReadOnlyExtension,
  moveToLine,
  replaceEditorText,
} from "@/features/editor/utils/editor-extensions";
import { findLanguage, LANGUAGE_LABEL, loadLanguage } from "@/features/editor/utils/language";
import { makeLineHistoryGutter } from "@/features/editor/utils/line-history-gutter";
import {
  getCursor,
  getSelectedRange,
  isSameCursor,
  isSameRange,
} from "@/features/editor/utils/selection";
import type { LineRange } from "@/utils/line-range";

// CodeMirror 가 Esc 뒤에 Tab 을 잡지 않는 시간과 같아야 한다
const LEAVE_MS = 2000;

// 편집기를 새로 만들지 않고 나중에 갈아 끼우는 설정의 자리
const READ_ONLY_SLOT = new Compartment();
const LINE_MARKS_SLOT = new Compartment();
const LANGUAGE_SLOT = new Compartment();
const LINE_HISTORY_SLOT = new Compartment();

export interface CodeEditorInput {
  label: string;
  path: string;
  value: string;
  indent: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  // 이 이슈에서 바뀐 줄
  markedLines: Set<number>;
  // 주소가 가리키는 줄
  picked: LineRange | null;
  // 값이 달라질 때마다 picked 로 간다
  jumpKey: string | undefined;
  lineHistory: LineHistoryView | null;
}

export function useCodeEditor({
  label,
  path,
  value,
  indent,
  onChange,
  readOnly,
  markedLines,
  picked,
  jumpKey,
  lineHistory,
}: CodeEditorInput) {
  const hintId = useId();
  const keysId = useId();
  const frameRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<HTMLButtonElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [selectedRange, setSelectedRange] = useState(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [isColored, setIsColored] = useState(false);
  const language = findLanguage(path);

  // 편집기는 처음 한 번만 만들어서, 그 안의 함수가 가장 최근 값을 보려면 ref 로 읽어야 한다
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  // 편집기와 마지막으로 주고받은 글. value 가 이것과 다르면 바깥에서 글을 바꾼 것이다
  const lastSentTextRef = useRef(value);
  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = value;
  });

  // 바깥에서 바꾼 글을 편집기에 넣는다. 한글을 조합하는 동안 글을 덮으면 치던 글자가 깨진다
  function syncValue() {
    const view = viewRef.current;
    if (view !== null && valueRef.current !== lastSentTextRef.current && !view.composing) {
      lastSentTextRef.current = valueRef.current;
      replaceEditorText(view, valueRef.current);
    }
  }

  function handleUpdate(update: ViewUpdate) {
    if (hasUserEdit(update)) {
      lastSentTextRef.current = update.state.doc.toString();
      onChangeRef.current(lastSentTextRef.current);
    }
    if (update.docChanged || update.selectionSet) {
      const { from, to } = update.state.selection.main;
      const newRange = getSelectedRange(update.state.doc, from, to);
      const newCursor = getCursor(update.state);
      setSelectedRange((old) => (isSameRange(old, newRange) ? old : newRange));
      setCursor((old) => (isSameCursor(old, newCursor) ? old : newCursor));
    }
  }

  useEffect(() => {
    if (frameRef.current === null) {
      return;
    }
    const view = new EditorView({
      parent: frameRef.current,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          LINE_HISTORY_SLOT.of([]),
          makeBaseExtensions(indent),
          EditorView.contentAttributes.of({
            "aria-label": label,
            "aria-describedby": `${hintId} ${keysId}`,
          }),
          EditorView.updateListener.of(handleUpdate),
          // 조합이 끝난 바로 뒤에는 CodeMirror 가 글을 정리하고 있어 조금 기다린다
          EditorView.domEventHandlers({
            compositionend: () => {
              window.setTimeout(syncValue, 100);
            },
          }),
          READ_ONLY_SLOT.of(makeReadOnlyExtension(readOnly)),
          LINE_MARKS_SLOT.of(makeLineMarks(markedLines, picked)),
          LANGUAGE_SLOT.of([]),
        ],
      }),
    });
    viewRef.current = view;
    lastSentTextRef.current = valueRef.current;

    let isRemoved = false;
    async function colorText() {
      if (language === null) {
        return;
      }
      try {
        const support = await loadLanguage(language);
        if (!isRemoved) {
          view.dispatch({ effects: LANGUAGE_SLOT.reconfigure(support) });
          setIsColored(true);
        }
      } catch {
        // 색칠 도구를 받지 못해도 글은 고칠 수 있다
      }
    }
    void colorText();

    return () => {
      isRemoved = true;
      view.destroy();
      viewRef.current = null;
    };
    // 의존성에 값을 넣으면 편집 칸을 새로 만들어 커서와 되돌리기 기록을 잃는다
  }, []);

  useEffect(syncValue, [value, readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: READ_ONLY_SLOT.reconfigure(makeReadOnlyExtension(readOnly)),
    });
  }, [readOnly]);

  const pickedStart = picked?.start;
  const pickedEnd = picked?.end;
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: LINE_MARKS_SLOT.reconfigure(makeLineMarks(markedLines, picked)),
    });
  }, [markedLines, pickedStart, pickedEnd]);

  const isHistoryShown = lineHistory !== null && lineHistory.isOn;
  const historyRanges = isHistoryShown ? lineHistory.ranges : undefined;
  const historyOriginal = lineHistory?.original ?? "";
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: LINE_HISTORY_SLOT.reconfigure(
        makeLineHistoryGutter(historyOriginal, historyRanges ?? []),
      ),
    });
  }, [historyRanges, historyOriginal]);

  // 줄로 바로 가는 링크를 눌렀으면 그 줄로, 그 줄이 없으면 편집 칸의 맨 위로 간다
  useEffect(() => {
    const view = viewRef.current;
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

  // Esc 를 누른 뒤 2초 동안은 Tab 이 들여쓰기가 아니라 편집 칸에서 나가는 키가 된다
  const [isLeaving, setIsLeaving] = useState(false);
  useEffect(() => {
    if (!isLeaving) {
      return;
    }
    const timer = window.setTimeout(() => setIsLeaving(false), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [isLeaving]);

  function announceLeaving(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      const isInText =
        event.target instanceof Element && event.target.closest(".cm-content") !== null;
      setIsLeaving(isInText && !readOnly && !event.defaultPrevented);
    } else if (event.key !== "Shift") {
      setIsLeaving(false);
    }
  }

  return {
    frameRef,
    askRef,
    hintId,
    keysId,
    selectedRange,
    cursor,
    languageLabel: language !== null && isColored ? LANGUAGE_LABEL[language] : "일반 글",
    isLeaving,
    announceLeaving,
    stopLeaving: () => setIsLeaving(false),
  };
}
