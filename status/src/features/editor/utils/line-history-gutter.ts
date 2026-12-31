import { type EditorState, type Extension, Facet } from "@codemirror/state";
import { type EditorView, gutter, GutterMarker, type Panel, showPanel, type BlockInfo, type ViewUpdate } from "@codemirror/view";

import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { type LineStamp, makeChangeByLine, makeLineStamps, makeToneBySha } from "@/features/editor/utils/line-history";
import { getFullTimeText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";

export function makeLineHistoryGutter(original: string, ranges: readonly LineHistoryRange[]): Extension {
  if (ranges.length === 0) {
    return [];
  }
  const originalLines: string[] = original.split("\n");
  const changeByLine: Map<number, LineChange> = makeChangeByLine(ranges, originalLines.length);
  const toneBySha: Map<string, number> = makeToneBySha(ranges);
  const editingMarker: StampMarker = new StampMarker("editing", 0);
  const markerByChange: Map<LineChange, StampMarker> = new Map<LineChange, StampMarker>();
  for (const { change } of ranges) {
    markerByChange.set(change, new StampMarker(change, toneBySha.get(change.sha) ?? 0));
  }

  function findMarker(stamp: LineStamp): GutterMarker | null {
    if (stamp === null) {
      return null;
    }
    return stamp === "editing" ? editingMarker : (markerByChange.get(stamp) ?? null);
  }

  return [
    lineStamps.compute(["doc"], (state: EditorState): LineStamp[] => makeLineStamps(originalLines, changeByLine, state.doc.toJSON())),
    showPanel.of(makeDetailPanel),
    gutter({
      class: "cm-line-stamps",
      lineMarker: (view: EditorView, line: BlockInfo): GutterMarker | null => {
        const lineNumber: number = view.state.doc.lineAt(line.from).number;
        return findMarker(findStamp(view.state, lineNumber));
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

const lineStamps: Facet<LineStamp[], LineStamp[] | null> = Facet.define<LineStamp[], LineStamp[] | null>({
  combine: (values: readonly LineStamp[][]): LineStamp[] => values[0] ?? null,
});

function findStamp(state: EditorState, line: number): LineStamp {
  return state.facet(lineStamps)?.[line - 1] ?? null;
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

  // GitHub 에서 온 글이 태그로 읽히지 않게 textContent 로만 넣는다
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
    box.append(day, makeElement("span", author, "cm-line-stamp-author"));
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

function makeElement(tag: "span" | "time" | "a", text: string, className = ""): HTMLElement {
  const element: HTMLAnchorElement | HTMLSpanElement | HTMLTimeElement = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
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
    dom,
    update: (update: ViewUpdate): void => {
      if (update.docChanged || update.selectionSet) {
        draw();
      }
    },
  };
}

function makeDetailElements(line: number, stamp: LineStamp): HTMLElement[] {
  const lineText: HTMLElement = makeElement("span", "");
  lineText.append(makeElement("span", String(line), baseStyles.data));
  if (stamp === null) {
    lineText.append("번째 줄에는 고친 기록이 없어요.");
    return [lineText];
  }
  if (stamp === "editing") {
    lineText.append("번째 줄은 지금 고치는 중이에요. 아직 올리지 않아서 기록이 없어요.");
    return [lineText];
  }

  const time: HTMLElement = makeElement("time", getFullTimeText(stamp.committedAt), baseStyles.data);
  time.setAttribute("datetime", stamp.committedAt);
  lineText.append("번째 줄을 마지막으로 고친 때 ", time);

  const author: HTMLElement = makeElement("span", "고친 사람 ");
  author.append(stamp.author === "" ? "알 수 없음" : makeElement("span", stamp.author, baseStyles.data));

  const title: HTMLElement = makeElement("span", "한 일 ");
  title.append(stamp.title === "" ? "적혀 있지 않음" : makeElement("span", stamp.title, baseStyles.data));

  const link: HTMLElement = makeElement("a", "GitHub 에서 이 고침 보기(새 탭)");
  link.setAttribute("href", stamp.url);
  link.setAttribute("target", "_blank");
  link.setAttribute("rel", "noopener noreferrer");
  return [lineText, author, title, link];
}
