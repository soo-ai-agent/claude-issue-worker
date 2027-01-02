import { type EditorState, type Extension, Facet } from "@codemirror/state";
import { type EditorView, gutter, GutterMarker, type BlockInfo, type ViewUpdate } from "@codemirror/view";

import type { LineChange, LineHistoryRange } from "@/features/editor/types";
import { type LineStamp, makeChangeByLine, makeLineStamps, makeToneBySha } from "@/features/editor/utils/line-history";
import { getFullTimeText } from "@/utils/time";

export function makeLineHistoryGutter(original: string, ranges: readonly LineHistoryRange[]): Extension {
  if (ranges.length === 0) {
    return [];
  }
  const originalLines: string[] = original.split("\n");
  const changeByLine: Map<number, LineChange> = makeChangeByLine(ranges, originalLines.length);
  const toneBySha: Map<string, number> = makeToneBySha(ranges);
  const markerByStamp: Map<LineStamp, StampMarker> = new Map<LineStamp, StampMarker>([["editing", new StampMarker("editing", 0)]]);
  for (const { change } of ranges) {
    markerByStamp.set(change, new StampMarker(change, toneBySha.get(change.sha) ?? 0));
  }

  return [
    lineStamps.compute(["doc"], (state: EditorState): LineStamp[] => makeLineStamps(originalLines, changeByLine, state.doc.toJSON())),
    gutter({
      class: "cm-line-stamps",
      lineMarker: (view: EditorView, line: BlockInfo): GutterMarker | null => {
        const lineNumber: number = view.state.doc.lineAt(line.from).number;
        return markerByStamp.get(getLineStamp(view.state, lineNumber)) ?? null;
      },
      lineMarkerChange: (update: ViewUpdate): boolean => update.docChanged,
      domEventHandlers: {
        mousedown: (view: EditorView, line: BlockInfo): boolean => {
          view.dispatch({ selection: { anchor: line.from } });
          view.focus();
          return true;
        },
      },
    }),
  ];
}

const lineStamps: Facet<LineStamp[], LineStamp[]> = Facet.define<LineStamp[], LineStamp[]>({
  combine: (values: readonly LineStamp[][]): LineStamp[] => values.flat(),
});

export function getLineStamp(state: EditorState, line: number): LineStamp {
  return state.facet(lineStamps)[line - 1] ?? "no-record";
}

class StampMarker extends GutterMarker {
  elementClass: string;

  constructor(
    readonly stamp: LineChange | "editing",
    tone: number,
  ) {
    super();
    this.elementClass = stamp === "editing" ? "cm-line-stamp-editing" : `cm-line-stamp-tone-${tone}`;
  }

  eq(other: StampMarker): boolean {
    return other.stamp === this.stamp;
  }

  // CodeMirror 는 DOM 만 받는다. GitHub 에서 온 글이 태그로 읽히지 않게 textContent 로만 넣는다
  toDOM(): Node {
    const box: HTMLSpanElement = document.createElement("span");
    box.className = "cm-line-stamp";
    if (this.stamp === "editing") {
      box.textContent = "고치는 중";
      box.title = "아직 올리지 않은 줄이에요.";
      return box;
    }
    const { title, committedAt, author }: LineChange = this.stamp;
    const day: HTMLSpanElement = document.createElement("span");
    day.textContent = getStampDayText(committedAt);
    const authorName: HTMLSpanElement = document.createElement("span");
    authorName.className = "cm-line-stamp-author";
    authorName.textContent = author;
    box.append(day, authorName);
    const authorText: string = author === "" ? "알 수 없음" : author;
    box.title = `${title}\n${getFullTimeText(committedAt)} · 고친 사람 ${authorText}`;
    return box;
  }
}

function getStampDayText(time: string): string {
  const date: Date = new Date(time);
  const month: string = String(date.getMonth() + 1).padStart(2, "0");
  const day: string = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}.${month}.${day}`;
}
