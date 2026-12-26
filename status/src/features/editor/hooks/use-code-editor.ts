import { Compartment, EditorState, type Extension, type SelectionRange } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { type KeyboardEvent, type RefObject, useEffect, useId, useRef, useState } from "react";

import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import type { LineHistoryView } from "@/features/editor/types/line-history-view";
import { hasUserEdit, makeBaseExtensions, makeLineMarks, makeReadOnlyExtension, moveToLine, replaceEditorText } from "@/features/editor/utils/editor-extensions";
import { LANGUAGE_LOADERS } from "@/features/editor/utils/editor-languages";
import { type CodeLanguage, LANGUAGE_LABEL, findLanguage } from "@/features/editor/utils/language";
import { makeLineHistoryGutter } from "@/features/editor/utils/line-history-gutter";
import { type Cursor, getCursor, getSelectedRange, isSameCursor, isSameRange } from "@/features/editor/utils/selection";
import type { LineRange } from "@/utils/line-range";

// CodeMirror 가 Esc 뒤에 Tab 을 잡지 않는 시간과 같아야 한다
const LEAVE_MS: number = 2000;
const NO_RANGES: readonly LineHistoryRange[] = [];

export interface CodeEditorInput {
  readonly label: string;
  readonly path: string;
  readonly value: string;
  readonly indent: string;
  readonly onChange: (value: string) => void;
  readonly readOnly: boolean;
  readonly markedLines: ReadonlySet<number>;
  readonly picked: LineRange | null;
  readonly jumpKey: string | undefined;
  readonly lineHistory: LineHistoryView | null;
}

export interface CodeEditorView {
  readonly frameRef: RefObject<HTMLDivElement | null>;
  readonly askRef: RefObject<HTMLButtonElement | null>;
  readonly hintId: string;
  readonly keysId: string;
  readonly isLeaving: boolean;
  readonly selectedRange: LineRange;
  readonly cursor: Cursor;
  readonly languageLabel: string;
  readonly announceLeaving: (event: KeyboardEvent<HTMLDivElement>) => void;
  readonly stopLeaving: () => void;
}

export function useCodeEditor({label, path, value, indent, onChange, readOnly, markedLines, picked, jumpKey, lineHistory}: CodeEditorInput): CodeEditorView {
  const hintId: string = useId();
  const keysId: string = useId();
  const frameRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const viewRef: RefObject<EditorView | null> = useRef<EditorView | null>(null);
  const askRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const onChangeRef: RefObject<(value: string) => void> = useRef<(value: string) => void>(onChange);
  const valueRef: RefObject<string> = useRef<string>(value);
  const lastSentTextRef: RefObject<string> = useRef<string>(value);
  const lockRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const marksRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const languageRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const undoHistoryRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const stampsRef: RefObject<Compartment> = useRef<Compartment>(new Compartment());
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  const [selectedRange, setSelectedRange] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const language: CodeLanguage | null = findLanguage(path);
  const [isColored, setIsColored] = useState<boolean>(false);

  // 한글을 조합하는 동안 글을 덮으면 치던 글자가 깨진다
  function syncValue(): void {
    const view: EditorView | null = viewRef.current;
    if (view !== null && valueRef.current !== lastSentTextRef.current && !view.composing) {
      lastSentTextRef.current = valueRef.current;
      replaceEditorText(view, valueRef.current, undoHistoryRef.current);
    }
  }
  const syncRef: RefObject<() => void> = useRef<() => void>(syncValue);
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
    function handleUpdate(update: ViewUpdate): void {
      if (hasUserEdit(update)) {
        lastSentTextRef.current = update.state.doc.toString();
        onChangeRef.current(lastSentTextRef.current);
      }
      if (update.docChanged || update.selectionSet) {
        const { from, to }: SelectionRange = update.state.selection.main;
        const newRange: LineRange = getSelectedRange(update.state.doc, from, to);
        const newCursor: Cursor = getCursor(update.state);
        setSelectedRange((old: LineRange): LineRange => (isSameRange(old, newRange) ? old : newRange));
        setCursor((old: Cursor): Cursor => (isSameCursor(old, newCursor) ? old : newCursor));
      }
    }
    const view: EditorView = new EditorView({
      parent: frame,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          stampsRef.current.of([]),
          makeBaseExtensions(undoHistoryRef.current, indent),
          EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": `${hintId} ${keysId}` }),
          EditorView.updateListener.of(handleUpdate),
          // 조합이 끝난 바로 뒤에는 CodeMirror 가 글을 정리하고 있어 조금 기다린다
          EditorView.domEventHandlers({ compositionend: (): void => { window.setTimeout((): void => syncRef.current(), 100); } }),
          lockRef.current.of(makeReadOnlyExtension(readOnly)),
          marksRef.current.of(makeLineMarks(markedLines, picked)),
          languageRef.current.of([]),
        ],
      }),
    });
    viewRef.current = view;
    lastSentTextRef.current = valueRef.current;
    let isRemoved: boolean = false;
    if (language !== null) {
      LANGUAGE_LOADERS[language]().then((support: Extension): void => {
        if (!isRemoved) {
          view.dispatch({ effects: languageRef.current.reconfigure(support) });
          setIsColored(true);
        }
      }).catch((): void => undefined);
    }
    return (): void => {
      isRemoved = true;
      view.destroy();
      viewRef.current = null;
    };
    // 의존성에 값을 넣으면 편집 칸을 새로 만들어 커서와 되돌리기 기록을 잃는다
  }, []);

  useEffect(syncValue, [value, readOnly]);

  useEffect((): void => {
    viewRef.current?.dispatch({ effects: lockRef.current.reconfigure(makeReadOnlyExtension(readOnly)) });
  }, [readOnly]);

  const pickedStart: number | undefined = picked?.start;
  const pickedEnd: number | undefined = picked?.end;
  useEffect((): void => {
    viewRef.current?.dispatch({ effects: marksRef.current.reconfigure(makeLineMarks(markedLines, picked)) });
  }, [markedLines, pickedStart, pickedEnd]);

  const stampRanges: readonly LineHistoryRange[] = lineHistory?.isOn === true ? lineHistory.ranges ?? NO_RANGES : NO_RANGES;
  const stampOriginal: string = lineHistory?.original ?? "";
  useEffect((): void => {
    viewRef.current?.dispatch({ effects: stampsRef.current.reconfigure(makeLineHistoryGutter(stampOriginal, stampRanges)) });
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
    moveToLine(view, pickedStart, askRef.current);
    setSelectedRange({ start: pickedStart, end: pickedEnd });
  }, [jumpKey, pickedStart, pickedEnd]);

  useEffect((): (() => void) | undefined => {
    if (!isLeaving) {
      return undefined;
    }
    const timer: number = window.setTimeout((): void => setIsLeaving(false), LEAVE_MS);
    return (): void => window.clearTimeout(timer);
  }, [isLeaving]);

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
    selectedRange: selectedRange,
    cursor: cursor,
    languageLabel: language !== null && isColored ? LANGUAGE_LABEL[language] : "일반 글",
    announceLeaving: announceLeaving,
    stopLeaving: (): void => setIsLeaving(false),
  };
}
