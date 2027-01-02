import { Compartment, EditorState, type Extension, type SelectionRange } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { type KeyboardEvent, useEffect, useId, useRef, useState, type RefObject } from "react";

import type { LineHistoryView, LineHistoryRange } from "@/features/editor/types";
import { hasUserEdit, makeBaseExtensions, makeLineMarks, makeReadOnlyExtension, moveToLine, replaceEditorText } from "@/features/editor/utils/editor-extensions";
import { CodeLanguage, findLanguage, LANGUAGE_LABEL, loadLanguage } from "@/features/editor/utils/language";
import type { LineStamp } from "@/features/editor/utils/line-history";
import { getLineStamp, makeLineHistoryGutter } from "@/features/editor/utils/line-history-gutter";
import { getCursor, getSelectedRange, isSameCursor, isSameRange, type Cursor } from "@/features/editor/utils/selection";
import { getRangeParam, type LineRange } from "@/utils/line-range";

const READ_ONLY_SLOT: Compartment = new Compartment();
const LINE_MARKS_SLOT: Compartment = new Compartment();
const LANGUAGE_SLOT: Compartment = new Compartment();
const LINE_HISTORY_SLOT: Compartment = new Compartment();
const NO_RANGES: LineHistoryRange[] = [];

export interface CodeEditorInput {
  label: string;
  path: string;
  value: string;
  original: string;
  indent: string;
  onChange: (value: string) => void;
  isReadOnly: boolean;
  markedLines: Set<number>;
  picked: LineRange | null;
  jumpKey: string;
  lineHistory: LineHistoryView;
}

interface TabLeave {
  isLeaving: boolean;
  checkLeaveKey: (event: KeyboardEvent<HTMLDivElement>) => void;
  stopLeaving: () => void;
}

export interface CodeEditorControls extends TabLeave {
  frameRef: RefObject<HTMLDivElement | null>;
  askRef: RefObject<HTMLButtonElement | null>;
  hintId: string;
  keysId: string;
  selectedRange: LineRange;
  cursor: Cursor;
  lineStamp: LineStamp;
  languageLabel: string;
}

export function useCodeEditor({ label, path, value, original, indent, onChange, isReadOnly, markedLines, picked, jumpKey, lineHistory }: CodeEditorInput): CodeEditorControls {
  const hintId: string = useId();
  const keysId: string = useId();
  const frameRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const askRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const viewRef: RefObject<EditorView | null> = useRef<EditorView | null>(null);
  const [selectedRange, setSelectedRange] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const [lineStamp, setLineStamp] = useState<LineStamp>("no-record");
  const [isColored, setIsColored] = useState<boolean>(false);
  const language: CodeLanguage = findLanguage(path);
  const tabLeave: TabLeave = useTabLeave(isReadOnly, viewRef);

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
      setCursor((old: Cursor): Cursor => (isSameCursor(old, newCursor) ? old : newCursor));
    }
  }

  function saveLineStamp(update: ViewUpdate): void {
    setLineStamp(getLineStamp(update.state, getCursor(update.state).line));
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
          EditorView.updateListener.of(saveLineStamp),
          // 조합이 끝난 바로 뒤에는 CodeMirror 가 글을 정리하고 있어 조금 기다린다
          EditorView.domEventHandlers({
            compositionend: (): void => {
              window.setTimeout(updateEditorText, 100);
            },
          }),
          READ_ONLY_SLOT.of(makeReadOnlyExtension(isReadOnly)),
          LINE_MARKS_SLOT.of(makeLineMarks(markedLines, picked)),
          LANGUAGE_SLOT.of([]),
        ],
      }),
    });
  }

  async function loadColors(view: EditorView): Promise<void> {
    try {
      const support: Extension = await loadLanguage(language);
      if (viewRef.current === view) {
        view.dispatch({ effects: LANGUAGE_SLOT.reconfigure(support) });
        setIsColored(true);
      }
    } catch {
      // 새로 배포하면 예전 화면이 찾는 언어 조각이 지워져 받지 못할 수 있다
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

  useEffect(updateEditorText, [value, isReadOnly]);

  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: READ_ONLY_SLOT.reconfigure(makeReadOnlyExtension(isReadOnly)),
    });
  }, [isReadOnly]);

  const pickedParam: string = picked === null ? "" : getRangeParam(picked);
  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: LINE_MARKS_SLOT.reconfigure(makeLineMarks(markedLines, picked)),
    });
  }, [markedLines, pickedParam]);

  const historyRanges: LineHistoryRange[] = lineHistory.status === "success" ? lineHistory.ranges : NO_RANGES;
  useEffect((): void => {
    viewRef.current?.dispatch({
      effects: LINE_HISTORY_SLOT.reconfigure(makeLineHistoryGutter(original, historyRanges)),
    });
  }, [historyRanges, original]);

  useEffect((): void => {
    const view: EditorView | null = viewRef.current;
    if (jumpKey === "" || view === null) {
      return;
    }
    if (picked === null || picked.end > view.state.doc.lines) {
      frameRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    moveToLine(view, picked.start, askRef.current);
    setSelectedRange(picked);
  }, [jumpKey, pickedParam]);

  return {
    frameRef,
    askRef,
    hintId,
    keysId,
    selectedRange,
    cursor,
    lineStamp,
    languageLabel: LANGUAGE_LABEL[isColored ? language : CodeLanguage.PLAIN],
    ...tabLeave,
  };
}

// CodeMirror 가 Esc 뒤에 Tab 을 잡지 않는 시간과 같아야 한다
const LEAVE_MS: number = 2000;

function useTabLeave(isReadOnly: boolean, viewRef: RefObject<EditorView | null>): TabLeave {
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  useEffect((): (() => void) => {
    const timer: number = window.setTimeout((): void => setIsLeaving(false), LEAVE_MS);
    return (): void => window.clearTimeout(timer);
  }, [isLeaving]);

  function checkLeaveKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      const isInText: boolean = viewRef.current?.hasFocus ?? false;
      setIsLeaving(isInText && !isReadOnly && !event.defaultPrevented);
    } else if (event.key !== "Shift") {
      setIsLeaving(false);
    }
  }

  return { isLeaving, checkLeaveKey, stopLeaving: (): void => setIsLeaving(false) };
}
