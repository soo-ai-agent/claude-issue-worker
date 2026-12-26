import { history } from "@codemirror/commands";
import { Annotation, type AnnotationType, type Compartment, EditorState, type Extension, type Range, RangeSet, Transaction } from "@codemirror/state";
import { EditorView, GutterMarker, lineNumberMarkers } from "@codemirror/view";

import type { LineRange } from "@/utils/line-range";

class LineMark extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }
}
const MARKED: LineMark = new LineMark("cm-line-mark");
const PICKED: LineMark = new LineMark("cm-line-picked");

export function lineMarks(markedLines: ReadonlySet<number>, picked: LineRange | null): Extension {
  return lineNumberMarkers.compute(["doc"], (state: EditorState): RangeSet<GutterMarker> => {
    const ranges: Range<GutterMarker>[] = [];
    for (let line: number = 1; line <= state.doc.lines; line += 1) {
      const isPicked: boolean = picked !== null && line >= picked.start && line <= picked.end;
      if (markedLines.has(line) || isPicked) {
        const from: number = state.doc.line(line).from;
        ranges.push(...(markedLines.has(line) ? [MARKED.range(from)] : []), ...(isPicked ? [PICKED.range(from)] : []));
      }
    }
    return RangeSet.of(ranges);
  });
}

export function lock(readOnly: boolean): Extension {
  return [EditorState.readOnly.of(readOnly), EditorView.contentAttributes.of({ "aria-readonly": String(readOnly), ...(readOnly ? { inputmode: "none" } : {}) })];
}

export const fromOutside: AnnotationType<boolean> = Annotation.define<boolean>();

export function replaceDoc(view: EditorView, value: string, undo: Compartment): void {
  const old: string = view.state.doc.toString();
  if (old === value) {
    return;
  }
  const shorter: number = Math.min(old.length, value.length);
  let from: number = 0;
  while (from < shorter && old.charCodeAt(from) === value.charCodeAt(from)) {
    from += 1;
  }
  let oldEnd: number = old.length;
  let newEnd: number = value.length;
  while (oldEnd > from && newEnd > from && old.charCodeAt(oldEnd - 1) === value.charCodeAt(newEnd - 1)) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  view.dispatch({
    changes: { from: from, to: oldEnd, insert: value.slice(from, newEnd) },
    annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
  });
  // 옛 되돌리기 기록을 남기면 Ctrl+Z 가 바깥에서 온 글에 옛 글을 섞는다
  view.dispatch({ effects: undo.reconfigure([]) });
  view.dispatch({ effects: undo.reconfigure(history()) });
}
