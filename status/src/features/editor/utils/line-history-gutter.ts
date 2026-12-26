import { type EditorState, type Extension, Facet } from "@codemirror/state";
import { type BlockInfo, type EditorView, gutter, GutterMarker, type Panel, showPanel, type ViewUpdate } from "@codemirror/view";

import type { LineChange } from "@/features/editor/types/line-change";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { changesByLine, type LineStamp, lineStampsOf, stampDayText, tonesOf } from "@/features/editor/utils/line-history";
import { fullTimeText } from "@/utils/time";

// 편집 칸의 줄마다(0번 칸이 첫 줄) 붙은 표시. 이 칸을 그리지 않을 때는 null
const lineStamps: Facet<readonly LineStamp[], readonly LineStamp[] | null> = Facet.define<readonly LineStamp[], readonly LineStamp[] | null>({
  combine: (values: readonly (readonly LineStamp[])[]): readonly LineStamp[] | null => values[0] ?? null,
});

// 줄 번호 왼쪽의 한 칸. 날짜와 고친 사람을 적고, 최근에 고친 줄일수록 바탕을 짙게 칠한다(뜻은 날짜 글자가 전한다)
class StampMarker extends GutterMarker {
  readonly elementClass: string;

  constructor(readonly stamp: LineChange | "editing", tone: number) {
    super();
    this.elementClass = stamp === "editing" ? "cm-line-stamp-editing" : `cm-line-stamp-tone-${tone}`;
  }

  eq(other: StampMarker): boolean {
    return other.stamp === this.stamp;
  }

  // CodeMirror 의 거터와 아래 패널은 React 밖의 위젯이라 DOM 노드를 직접 만들어 돌려줘야 한다(toDOM, Panel.dom). React 가 그린 요소는 건드리지 않는다.
  // GitHub 에서 온 글은 textContent 로만 넣는다
  toDOM(): Node {
    const box: HTMLSpanElement = document.createElement("span");
    box.className = "cm-line-stamp";
    if (this.stamp === "editing") {
      box.textContent = "고치는 중";
      box.title = "아직 올리지 않은 줄이에요.";
      return box;
    }
    const day: HTMLSpanElement = document.createElement("span");
    day.textContent = stampDayText(this.stamp.committedAt);
    const author: HTMLSpanElement = document.createElement("span");
    author.className = "cm-line-stamp-author";
    author.textContent = this.stamp.author;
    box.append(day, author);
    box.title = `${this.stamp.title}\n${fullTimeText(this.stamp.committedAt)} · 고친 사람 ${this.stamp.author || "알 수 없음"}`;
    return box;
  }
}

// 글 한 토막을 만든다. className 이 "data" 면 GitHub 에서 온 값의 색이다
function piece(tag: "span" | "time" | "a", text: string, className: string = ""): HTMLElement {
  const element: HTMLElement = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

// 편집 칸 맨 아래에 커서가 있는 줄의 기록을 적는다. 커서를 옮길 때마다 바뀌므로 낭독기에 알리지는 않는다(편집 칸 다음 글로 읽는다)
function detailPanel(view: EditorView): Panel {
  const dom: HTMLDivElement = document.createElement("div");
  dom.className = "cm-line-stamp-detail";
  let drawn: string = "";
  function draw(): void {
    const line: number = view.state.doc.lineAt(view.state.selection.main.head).number;
    const stamp: LineStamp = view.state.facet(lineStamps)?.[line - 1] ?? null;
    const key: string = `${line} ${stamp === null || stamp === "editing" ? stamp : stamp.sha}`;
    if (key === drawn) {
      return;
    }
    drawn = key;
    const where: HTMLElement = piece("span", "");
    where.append(piece("span", String(line), "data"));
    if (stamp === null) {
      where.append("번째 줄에는 고친 기록이 없어요.");
      dom.replaceChildren(where);
    } else if (stamp === "editing") {
      where.append("번째 줄은 지금 고치는 중이에요. 아직 올리지 않아서 기록이 없어요.");
      dom.replaceChildren(where);
    } else {
      const time: HTMLElement = piece("time", fullTimeText(stamp.committedAt), "data");
      time.setAttribute("datetime", stamp.committedAt);
      where.append("번째 줄을 마지막으로 고친 때 ", time);
      const author: HTMLElement = piece("span", "고친 사람 ");
      author.append(stamp.author === "" ? "알 수 없음" : piece("span", stamp.author, "data"));
      const title: HTMLElement = piece("span", "한 일 ");
      title.append(stamp.title === "" ? "적혀 있지 않음" : piece("span", stamp.title, "data"));
      const link: HTMLElement = piece("a", "GitHub 에서 이 고침 보기(새 탭)");
      // 주소는 요청 함수가 확인한 sha 로 만든 것이다
      link.setAttribute("href", stamp.url);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
      dom.replaceChildren(where, author, title, link);
    }
  }
  draw();
  return { dom: dom, update: (update: ViewUpdate): void => { if (update.docChanged || update.selectionSet) { draw(); } } };
}

/**
 * 줄 번호 왼쪽에 그 줄을 마지막으로 고친 날짜와 고친 사람을 적는 칸입니다(젯브레인의 Annotate).
 * 올라가 있는 글과 편집 칸의 글을 견주어, 아직 올리지 않은 줄에는 「고치는 중」을 적어요. 글을 칠 때마다 다시 견줘요.
 * 칸을 누르면 그 줄로 커서가 가고, 편집 칸 맨 아래에 그 줄의 자세한 기록(고친 시각, 고친 사람, 한 일, GitHub 링크)이 나와요. 이 칸은 낭독기에 읽히지 않아서(CodeMirror 의 거터)
 * 낭독기와 키보드는 커서를 옮겨 아래의 기록을 읽어요.
 *
 * @param original - 올라가 있는 글(줄 끝은 \n).
 * @param ranges - 그 글의 줄 구간마다 고친 커밋.
 */
export function lineHistoryGutter(original: string, ranges: readonly LineHistoryRange[]): Extension {
  const originalLines: string[] = original.split("\n");
  const changes: (LineChange | undefined)[] = changesByLine(ranges, originalLines.length);
  const tones: Map<string, number> = tonesOf(ranges);
  const editing: StampMarker = new StampMarker("editing", 0);
  // 같은 커밋의 줄은 표시 하나를 함께 쓴다
  const markers: Map<LineChange, StampMarker> = new Map(ranges.map((range: LineHistoryRange): [LineChange, StampMarker] => [range.change, new StampMarker(range.change, tones.get(range.change.sha) ?? 0)]));
  return [
    lineStamps.compute(["doc"], (state: EditorState): readonly LineStamp[] => lineStampsOf(originalLines, changes, state.doc.toJSON())),
    showPanel.of(detailPanel),
    gutter({
      class: "cm-line-stamps",
      lineMarker: (view: EditorView, line: BlockInfo): GutterMarker | null => {
        const stamp: LineStamp = view.state.facet(lineStamps)?.[view.state.doc.lineAt(line.from).number - 1] ?? null;
        return stamp === null ? null : stamp === "editing" ? editing : markers.get(stamp) ?? null;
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
