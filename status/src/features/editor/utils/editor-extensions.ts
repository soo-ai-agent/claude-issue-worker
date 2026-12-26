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

// 줄 번호 칸에 초록 줄과 가리킨 줄을 그린다. 글이 바뀌어 그 줄이 없어졌으면 그리지 않는다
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

// 읽기 전용이어도 글을 고르고 찾을 수 있다. 고칠 수만 없다
export function lock(readOnly: boolean): Extension {
  // 읽기 전용일 때는 휴대폰의 화면 키보드를 올리지 않는다(inputmode). 포커스와 글 고르기는 그대로 된다
  return [EditorState.readOnly.of(readOnly), EditorView.contentAttributes.of({ "aria-readonly": String(readOnly), ...(readOnly ? { inputmode: "none" } : {}) })];
}

// 바깥(다른 탭, 「되돌리기」)에서 온 글로 바꾼 것이라는 표시. 이 변경은 onChange 로 되돌려 보내지 않는다
export const fromOutside: AnnotationType<boolean> = Annotation.define<boolean>();

// 바깥에서 온 글로 맞춘다. 달라진 가운데 토막만 바꿔서 커서와 화면 자리가 가능한 한 그대로 남는다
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
    // 내가 친 글이 아니라서 Ctrl+Z 로 되살리지 않는다
    annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
  });
  // 앞서 쌓인 되돌리기 기록은 버린다. 남겨 두면 Ctrl+Z 가 옛 기록을 바깥 글 위에 덧적용해 어느 쪽도 아닌 글을 만든다
  view.dispatch({ effects: undo.reconfigure([]) });
  view.dispatch({ effects: undo.reconfigure(history()) });
}
