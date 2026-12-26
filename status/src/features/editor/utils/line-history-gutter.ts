import { type EditorState, type Extension, Facet } from "@codemirror/state";
import { type BlockInfo, type EditorView, gutter, GutterMarker, type Panel, showPanel, type ViewUpdate } from "@codemirror/view";

import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { makeChangesByLine, type LineStamp, makeLineStamps, formatStampDay, makeToneBySha } from "@/features/editor/utils/line-history";
import { getFullTimeText } from "@/utils/time";

const lineStamps: Facet<readonly LineStamp[], readonly LineStamp[] | null> = Facet.define<readonly LineStamp[], readonly LineStamp[] | null>({
  combine: (values: readonly (readonly LineStamp[])[]): readonly LineStamp[] | null => values[0] ?? null,
});

function findStamp(state: EditorState, line: number): LineStamp {
  return state.facet(lineStamps)?.[line - 1] ?? null;
}

class StampMarker extends GutterMarker {
  readonly elementClass: string;

  constructor(readonly stamp: LineChange | "editing", tone: number) {
    super();
    this.elementClass = stamp === "editing" ? "cm-line-stamp-editing" : `cm-line-stamp-tone-${tone}`;
  }

  eq(other: StampMarker): boolean {
    return other.stamp === this.stamp;
  }

  // GitHub 에서 온 글이 태그로 읽히지 않게 textContent 로만 넣는다
  toDOM(): Node {
    const box: HTMLSpanElement = document.createElement("span");
    box.className = "cm-line-stamp";
    if (this.stamp === "editing") {
      box.textContent = "고치는 중";
      box.title = "아직 올리지 않은 줄이에요.";
      return box;
    }
    const day: HTMLSpanElement = document.createElement("span");
    day.textContent = formatStampDay(this.stamp.committedAt);
    const author: HTMLSpanElement = document.createElement("span");
    author.className = "cm-line-stamp-author";
    author.textContent = this.stamp.author;
    box.append(day, author);
    box.title = `${this.stamp.title}\n${getFullTimeText(this.stamp.committedAt)} · 고친 사람 ${this.stamp.author || "알 수 없음"}`;
    return box;
  }
}

function makeElement(tag: "span" | "time" | "a", text: string, className: string = ""): HTMLElement {
  const element: HTMLElement = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function makeDetailElements(line: number, stamp: LineStamp): HTMLElement[] {
  const lineText: HTMLElement = makeElement("span", "");
  lineText.append(makeElement("span", String(line), "data"));
  if (stamp === null) {
    lineText.append("번째 줄에는 고친 기록이 없어요.");
    return [lineText];
  }
  if (stamp === "editing") {
    lineText.append("번째 줄은 지금 고치는 중이에요. 아직 올리지 않아서 기록이 없어요.");
    return [lineText];
  }
  const time: HTMLElement = makeElement("time", getFullTimeText(stamp.committedAt), "data");
  time.setAttribute("datetime", stamp.committedAt);
  lineText.append("번째 줄을 마지막으로 고친 때 ", time);
  const author: HTMLElement = makeElement("span", "고친 사람 ");
  author.append(stamp.author === "" ? "알 수 없음" : makeElement("span", stamp.author, "data"));
  const title: HTMLElement = makeElement("span", "한 일 ");
  title.append(stamp.title === "" ? "적혀 있지 않음" : makeElement("span", stamp.title, "data"));
  const link: HTMLElement = makeElement("a", "GitHub 에서 이 고침 보기(새 탭)");
  link.setAttribute("href", stamp.url);
  link.setAttribute("target", "_blank");
  link.setAttribute("rel", "noopener noreferrer");
  return [lineText, author, title, link];
}

function makeDetailPanel(view: EditorView): Panel {
  const dom: HTMLDivElement = document.createElement("div");
  dom.className = "cm-line-stamp-detail";
  let drawnKey: string = "";
  function draw(): void {
    const line: number = view.state.doc.lineAt(view.state.selection.main.head).number;
    const stamp: LineStamp = findStamp(view.state, line);
    const stampKey: string | null = stamp === null || stamp === "editing" ? stamp : stamp.sha;
    const key: string = `${line} ${stampKey}`;
    if (key !== drawnKey) {
      drawnKey = key;
      dom.replaceChildren(...makeDetailElements(line, stamp));
    }
  }
  draw();
  return {
    dom: dom,
    update: (update: ViewUpdate): void => {
      if (update.docChanged || update.selectionSet) {
        draw();
      }
    },
  };
}

export function makeLineHistoryGutter(original: string, ranges: readonly LineHistoryRange[]): Extension {
  if (ranges.length === 0) {
    return [];
  }
  const originalLines: string[] = original.split("\n");
  const changeByLine: (LineChange | undefined)[] = makeChangesByLine(ranges, originalLines.length);
  const toneBySha: Map<string, number> = makeToneBySha(ranges);
  const editingMarker: StampMarker = new StampMarker("editing", 0);
  const markerByChange: Map<LineChange, StampMarker> = new Map(ranges.map(({ change }: LineHistoryRange): [LineChange, StampMarker] => [
    change,
    new StampMarker(change, toneBySha.get(change.sha) ?? 0),
  ]));
  return [
    lineStamps.compute(["doc"], (state: EditorState): readonly LineStamp[] => makeLineStamps(originalLines, changeByLine, state.doc.toJSON())),
    showPanel.of(makeDetailPanel),
    gutter({
      class: "cm-line-stamps",
      lineMarker: (view: EditorView, line: BlockInfo): GutterMarker | null => {
        const stamp: LineStamp = findStamp(view.state, view.state.doc.lineAt(line.from).number);
        if (stamp === null) {
          return null;
        }
        return stamp === "editing" ? editingMarker : markerByChange.get(stamp) ?? null;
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
