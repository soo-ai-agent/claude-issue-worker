// 편집기(CodeMirror)의 설정과, 편집기의 글과 커서를 옮기는 함수
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentMore } from "@codemirror/commands";
import {
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import {
  Annotation,
  type ChangeSpec,
  Compartment,
  EditorState,
  type Extension,
  type Range,
  RangeSet,
  Transaction,
} from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  GutterMarker,
  highlightActiveLine,
  highlightActiveLineGutter,
  type KeyBinding,
  keymap,
  lineNumberMarkers,
  lineNumbers,
  type ViewUpdate,
} from "@codemirror/view";

import { HIGHLIGHT, PHRASES, THEME } from "@/features/editor/utils/editor-theme";
import type { LineRange } from "@/utils/line-range";

const UNDO_HISTORY_SLOT = new Compartment();

// Tab 은 고른 글이 있으면 그 줄을 들여 쓰고, 없으면 커서 자리에 들여쓰기를 넣는다
const INSERT_INDENT: KeyBinding = {
  key: "Tab",
  run: (view) => {
    if (view.state.readOnly) {
      return false;
    }
    const hasSelectedText = view.state.selection.ranges.some((range) => !range.empty);
    if (hasSelectedText) {
      return indentMore(view);
    }
    view.dispatch(view.state.replaceSelection(view.state.facet(indentUnit)), {
      scrollIntoView: true,
      userEvent: "input",
    });
    return true;
  },
};

export function makeBaseExtensions(indent: string): Extension {
  return [
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    drawSelection(),
    UNDO_HISTORY_SLOT.of(history()),
    bracketMatching(),
    closeBrackets(),
    indentOnInput(),
    search({ top: true }),
    syntaxHighlighting(HIGHLIGHT),
    THEME,
    EditorState.tabSize.of(2),
    EditorState.phrases.of(PHRASES),
    indentUnit.of(indent),
    keymap.of([
      INSERT_INDENT,
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...historyKeymap,
      ...searchKeymap,
    ]),
  ];
}

class LineMark extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }
}
const MARKED = new LineMark("cm-line-mark");
const PICKED = new LineMark("cm-line-picked");

// 줄 번호에 색을 칠한다. markedLines 는 이 이슈에서 바뀐 줄, picked 는 주소가 가리키는 줄이다
export function makeLineMarks(markedLines: Set<number>, picked: LineRange | null): Extension {
  return lineNumberMarkers.compute(["doc"], (state) => {
    const marks: Range<GutterMarker>[] = [];
    for (let line = 1; line <= state.doc.lines; line += 1) {
      const lineStart = state.doc.line(line).from;
      const isPicked = picked !== null && line >= picked.start && line <= picked.end;
      if (markedLines.has(line)) {
        marks.push(MARKED.range(lineStart));
      }
      if (isPicked) {
        marks.push(PICKED.range(lineStart));
      }
    }
    return RangeSet.of(marks);
  });
}

export function makeReadOnlyExtension(readOnly: boolean): Extension {
  const attributes: Record<string, string> = { "aria-readonly": String(readOnly) };
  if (readOnly) {
    // 휴대폰에서 읽기만 할 때는 자판을 띄우지 않는다
    attributes.inputmode = "none";
  }
  return [EditorState.readOnly.of(readOnly), EditorView.contentAttributes.of(attributes)];
}

// 사람이 친 것이 아니라 화면이 넣은 글에 붙이는 표시
const fromOutside = Annotation.define<boolean>();

export function hasUserEdit(update: ViewUpdate): boolean {
  const isFromOutside = update.transactions.some(
    (transaction) => transaction.annotation(fromOutside) === true,
  );
  return update.docChanged && !isFromOutside;
}

// 앞뒤의 같은 글자는 두고 달라진 가운데만 바꾼다. 통째로 바꾸면 커서가 제자리를 잃는다
function makeSmallestChange(oldText: string, newText: string): ChangeSpec {
  const shorterLength = Math.min(oldText.length, newText.length);
  let start = 0;
  while (start < shorterLength && oldText.charCodeAt(start) === newText.charCodeAt(start)) {
    start += 1;
  }
  let oldEnd = oldText.length;
  let newEnd = newText.length;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldText.charCodeAt(oldEnd - 1) === newText.charCodeAt(newEnd - 1)
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  return { from: start, to: oldEnd, insert: newText.slice(start, newEnd) };
}

export function replaceEditorText(view: EditorView, newText: string) {
  const oldText = view.state.doc.toString();
  if (oldText === newText) {
    return;
  }
  view.dispatch({
    changes: makeSmallestChange(oldText, newText),
    annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
  });
  // 옛 되돌리기 기록을 남기면 Ctrl+Z 가 바깥에서 온 글에 옛 글을 섞는다
  view.dispatch({ effects: UNDO_HISTORY_SLOT.reconfigure([]) });
  view.dispatch({ effects: UNDO_HISTORY_SLOT.reconfigure(history()) });
}

// 줄로 간다. 요청 버튼이 있으면 바로 요청할 수 있게 포커스는 버튼에 둔다
export function moveToLine(view: EditorView, line: number, askButton: HTMLButtonElement | null) {
  const lineStart = view.state.doc.line(line).from;
  const scrollToLine = EditorView.scrollIntoView(lineStart, { y: "center" });
  if (askButton === null) {
    view.focus();
    view.dispatch({ selection: { anchor: lineStart }, effects: scrollToLine });
    return;
  }
  askButton.focus({ preventScroll: true });
  view.dispatch({ effects: scrollToLine });
}
