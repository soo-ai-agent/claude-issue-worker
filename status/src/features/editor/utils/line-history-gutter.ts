// 편집 칸의 줄 번호 왼쪽에 줄마다 고친 때를 붙이고, 커서가 있는 줄의 기록을 아래에 자세히 적는다
import { type EditorState, type Extension, Facet } from "@codemirror/state";
import { type EditorView, gutter, GutterMarker, type Panel, showPanel } from "@codemirror/view";

import type { LineChange, LineHistoryRange } from "@/features/editor/types";
import {
  type LineStamp,
  makeChangesByLine,
  makeLineStamps,
  makeToneBySha,
} from "@/features/editor/utils/line-history";
import { getFullTimeText } from "@/utils/time";

export function makeLineHistoryGutter(original: string, ranges: LineHistoryRange[]): Extension {
  if (ranges.length === 0) {
    return [];
  }
  const originalLines = original.split("\n");
  const changesByLine = makeChangesByLine(ranges, originalLines.length);
  const toneBySha = makeToneBySha(ranges);
  const editingMarker = new StampMarker("editing", 0);
  const markerByChange = new Map<LineChange, StampMarker>();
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
    lineStamps.compute(["doc"], (state) =>
      makeLineStamps(originalLines, changesByLine, state.doc.toJSON()),
    ),
    showPanel.of(makeDetailPanel),
    gutter({
      class: "cm-line-stamps",
      lineMarker: (view, line) => {
        const lineNumber = view.state.doc.lineAt(line.from).number;
        return findMarker(findStamp(view.state, lineNumber));
      },
      lineMarkerChange: (update) => update.docChanged,
      domEventHandlers: {
        mousedown: (view, line) => {
          view.dispatch({ selection: { anchor: line.from } });
          view.focus();
          return true;
        },
      },
    }),
  ];
}

const lineStamps = Facet.define<LineStamp[], LineStamp[] | null>({
  combine: (values) => values[0] ?? null,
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
    this.elementClass =
      stamp === "editing" ? "cm-line-stamp-editing" : `cm-line-stamp-tone-${tone}`;
  }

  eq(other: StampMarker): boolean {
    return other.stamp === this.stamp;
  }

  // GitHub 에서 온 글이 태그로 읽히지 않게 textContent 로만 넣는다
  toDOM(): Node {
    const box = document.createElement("span");
    box.className = "cm-line-stamp";
    if (this.stamp === "editing") {
      box.textContent = "고치는 중";
      box.title = "아직 올리지 않은 줄이에요.";
      return box;
    }
    const { title, committedAt, author } = this.stamp;
    const day = document.createElement("span");
    day.textContent = formatStampDay(committedAt);
    box.append(day, makeElement("span", author, "cm-line-stamp-author"));
    const authorText = author === "" ? "알 수 없음" : author;
    box.title = `${title}\n${getFullTimeText(committedAt)} · 고친 사람 ${authorText}`;
    return box;
  }
}

// 예: 2026.01.05
function formatStampDay(time: string): string {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}.${month}.${day}`;
}

function makeElement(tag: "span" | "time" | "a", text: string, className = ""): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function makeDetailPanel(view: EditorView): Panel {
  const dom = document.createElement("div");
  dom.className = "cm-line-stamp-detail";
  let drawnKey = "";

  function draw() {
    const line = view.state.doc.lineAt(view.state.selection.main.head).number;
    const stamp = findStamp(view.state, line);
    const stampKey = stamp === null || stamp === "editing" ? stamp : stamp.sha;
    const key = `${line} ${stampKey}`;
    if (key !== drawnKey) {
      drawnKey = key;
      dom.replaceChildren(...makeDetailElements(line, stamp));
    }
  }

  draw();
  return {
    dom,
    update: (update) => {
      if (update.docChanged || update.selectionSet) {
        draw();
      }
    },
  };
}

function makeDetailElements(line: number, stamp: LineStamp): HTMLElement[] {
  const lineText = makeElement("span", "");
  lineText.append(makeElement("span", String(line), "data"));
  if (stamp === null) {
    lineText.append("번째 줄에는 고친 기록이 없어요.");
    return [lineText];
  }
  if (stamp === "editing") {
    lineText.append("번째 줄은 지금 고치는 중이에요. 아직 올리지 않아서 기록이 없어요.");
    return [lineText];
  }

  const time = makeElement("time", getFullTimeText(stamp.committedAt), "data");
  time.setAttribute("datetime", stamp.committedAt);
  lineText.append("번째 줄을 마지막으로 고친 때 ", time);

  const author = makeElement("span", "고친 사람 ");
  author.append(stamp.author === "" ? "알 수 없음" : makeElement("span", stamp.author, "data"));

  const title = makeElement("span", "한 일 ");
  title.append(stamp.title === "" ? "적혀 있지 않음" : makeElement("span", stamp.title, "data"));

  const link = makeElement("a", "GitHub 에서 이 고침 보기(새 탭)");
  link.setAttribute("href", stamp.url);
  link.setAttribute("target", "_blank");
  link.setAttribute("rel", "noopener noreferrer");
  return [lineText, author, title, link];
}
