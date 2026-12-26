import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentMore } from "@codemirror/commands";
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { Annotation, type AnnotationType, type ChangeSpec, type Compartment, EditorState, type Extension, type Range, RangeSet, type SelectionRange, type StateEffect, Transaction } from "@codemirror/state";
import { drawSelection, EditorView, GutterMarker, highlightActiveLine, highlightActiveLineGutter, type KeyBinding, keymap, lineNumberMarkers, lineNumbers, type ViewUpdate } from "@codemirror/view";

import { HIGHLIGHT, PHRASES, THEME } from "@/features/editor/utils/editor-theme";
import type { LineRange } from "@/utils/line-range";

const INSERT_INDENT: KeyBinding = {
  key: "Tab",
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

export function makeBaseExtensions(undoHistory: Compartment, indent: string): Extension {
  return [
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    drawSelection(),
    undoHistory.of(history()),
    bracketMatching(),
    closeBrackets(),
    indentOnInput(),
    search({ top: true }),
    syntaxHighlighting(HIGHLIGHT),
    THEME,
    EditorState.tabSize.of(2),
    EditorState.phrases.of(PHRASES),
    indentUnit.of(indent),
    keymap.of([INSERT_INDENT, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
  ];
}

class LineMark extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }
}
const MARKED: LineMark = new LineMark("cm-line-mark");
const PICKED: LineMark = new LineMark("cm-line-picked");

export function makeLineMarks(markedLines: ReadonlySet<number>, picked: LineRange | null): Extension {
  return lineNumberMarkers.compute(["doc"], (state: EditorState): RangeSet<GutterMarker> => {
    const marks: Range<GutterMarker>[] = [];
    for (let line: number = 1; line <= state.doc.lines; line += 1) {
      if (markedLines.has(line)) {
        marks.push(MARKED.range(state.doc.line(line).from));
      }
      if (picked !== null && line >= picked.start && line <= picked.end) {
        marks.push(PICKED.range(state.doc.line(line).from));
      }
    }
    return RangeSet.of(marks);
  });
}

export function makeReadOnlyExtension(readOnly: boolean): Extension {
  const attributes: Record<string, string> = readOnly ? { "aria-readonly": "true", inputmode: "none" } : { "aria-readonly": "false" };
  return [EditorState.readOnly.of(readOnly), EditorView.contentAttributes.of(attributes)];
}

const fromOutside: AnnotationType<boolean> = Annotation.define<boolean>();

export function hasUserEdit(update: ViewUpdate): boolean {
  return update.docChanged && !update.transactions.some((transaction: Transaction): boolean => transaction.annotation(fromOutside) === true);
}

function makeSmallestChange(oldText: string, newText: string): ChangeSpec {
  const shorterLength: number = Math.min(oldText.length, newText.length);
  let start: number = 0;
  while (start < shorterLength && oldText.charCodeAt(start) === newText.charCodeAt(start)) {
    start += 1;
  }
  let oldEnd: number = oldText.length;
  let newEnd: number = newText.length;
  while (oldEnd > start && newEnd > start && oldText.charCodeAt(oldEnd - 1) === newText.charCodeAt(newEnd - 1)) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  return { from: start, to: oldEnd, insert: newText.slice(start, newEnd) };
}

export function replaceEditorText(view: EditorView, newText: string, undoHistory: Compartment): void {
  const oldText: string = view.state.doc.toString();
  if (oldText === newText) {
    return;
  }
  view.dispatch({
    changes: makeSmallestChange(oldText, newText),
    annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
  });
  // 옛 되돌리기 기록을 남기면 Ctrl+Z 가 바깥에서 온 글에 옛 글을 섞는다
  view.dispatch({ effects: undoHistory.reconfigure([]) });
  view.dispatch({ effects: undoHistory.reconfigure(history()) });
}

export function moveToLine(view: EditorView, line: number, askButton: HTMLButtonElement | null): void {
  const lineStart: number = view.state.doc.line(line).from;
  const scrollToLine: StateEffect<unknown> = EditorView.scrollIntoView(lineStart, { y: "center" });
  if (askButton === null) {
    view.focus();
    view.dispatch({ selection: { anchor: lineStart }, effects: scrollToLine });
    return;
  }
  askButton.focus({ preventScroll: true });
  view.dispatch({ effects: scrollToLine });
}
