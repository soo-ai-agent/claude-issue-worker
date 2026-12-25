import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentMore } from "@codemirror/commands";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { search, searchKeymap } from "@codemirror/search";
import { Annotation, Compartment, EditorState, type Extension, type Range, RangeSet, Transaction } from "@codemirror/state";
import {
  drawSelection, EditorView, GutterMarker, highlightActiveLine, highlightActiveLineGutter, type KeyBinding, keymap, lineNumberMarkers, lineNumbers,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { type JSX, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

import type { LineHistoryRange } from "@/api/line-history";
import { type LineRange, rangeLabel } from "@/features/dashboard/utils/code-request";
import { lineHistoryGutter } from "@/features/editor/components/line-history-gutter";
import { CodeLanguage, LANGUAGE_LABEL, languageOfPath } from "@/features/editor/utils/language";
import { rangeOfSelection } from "@/features/editor/utils/selection";
import { getErrorMessage } from "@/lib/error";
import styles from "@styles/features/editor/components/code-editor.module.css";
// 편집 칸의 글꼴(라틴 글자, 굵기 400 하나). 이 화면의 파일 묶음에 함께 실어, 바깥 서버에서 받지 않는다
import "@fontsource/jetbrains-mono/latin-400.css";

/** 「줄마다 고친 때 보기」에 쓰는 값입니다. */
export interface LineHistoryView {
  readonly isOn: boolean;
  readonly onToggle: () => void;
  // 올라가 있는 글(줄 끝은 \n). 편집 칸의 글과 견주어 아직 올리지 않은 줄을 가린다
  readonly original: string;
  // 줄 구간마다 고친 커밋. 꺼져 있거나 읽는 중이면 undefined
  readonly ranges: readonly LineHistoryRange[] | undefined;
  // 읽지 못했으면 그 오류
  readonly error: Error | null;
  readonly onRetry: () => void;
}

interface CodeEditorProps {
  // 화면 낭독기가 읽을 이름. 예: "src/cart.js 코드"
  readonly label: string;
  // 파일 경로. 확장자로 색칠할 언어를 고른다
  readonly path: string;
  readonly value: string;
  // Tab 을 누르면 넣을 들여쓰기(탭 하나 또는 빈칸 둘)
  readonly indent: string;
  readonly onChange: (value: string) => void;
  // 고칠 수 없는 파일이나 커밋을 올리는 동안 true. 같은 칸을 읽기만 하게 보여 준다. 까닭은 children 으로 알린다
  readonly readOnly: boolean;
  // 줄 번호 옆에 초록 줄로 표시할 줄(이 이슈에서 바뀐 줄)
  readonly markedLines: ReadonlySet<number>;
  // 줄 번호를 짙게 칠할 줄(주소가 가리키는 줄). jumpKey 가 바뀔 때마다 그 줄로 화면을 옮긴다
  readonly picked: LineRange | null;
  readonly jumpKey: string | undefined;
  // 고른 줄로 Claude 에게 요청하기. 요청할 수 없으면 null 이고 버튼을 그리지 않는다
  readonly onAsk: ((range: LineRange) => void) | null;
  // 줄마다 고친 때 보기. 줄 번호가 올라가 있는 코드와 어긋나는 파일이면 null 이고 버튼을 그리지 않는다
  readonly lineHistory: LineHistoryView | null;
  // 편집 칸 위의 안내(읽기 전용인 까닭 등). 편집 칸의 설명으로도 읽힌다
  readonly children?: ReactNode;
}

// 언어 묶음은 그 언어의 파일을 열 때만 받는다
const LANGUAGE_LOADERS: Record<CodeLanguage, () => Promise<Extension>> = {
  [CodeLanguage.JAVASCRIPT]: async () => (await import("@codemirror/lang-javascript")).javascript({ jsx: true }),
  [CodeLanguage.TYPESCRIPT]: async () => (await import("@codemirror/lang-javascript")).javascript({ typescript: true }),
  [CodeLanguage.TSX]: async () => (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true }),
  [CodeLanguage.JSON]: async () => (await import("@codemirror/lang-json")).json(),
  [CodeLanguage.CSS]: async () => (await import("@codemirror/lang-css")).css(),
  [CodeLanguage.HTML]: async () => (await import("@codemirror/lang-html")).html(),
  [CodeLanguage.MARKDOWN]: async () => (await import("@codemirror/lang-markdown")).markdown(),
  [CodeLanguage.YAML]: async () => (await import("@codemirror/lang-yaml")).yaml(),
  [CodeLanguage.PYTHON]: async () => (await import("@codemirror/lang-python")).python(),
  [CodeLanguage.SHELL]: async () => StreamLanguage.define((await import("@codemirror/legacy-modes/mode/shell")).shell),
};

// 색은 styles.css 의 --ed-* 변수다. 화면 테마(밝게/어둡게)가 바뀌면 변수 값이 바뀌어 편집 칸도 따라 바뀐다
const HIGHLIGHT: HighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier, tags.self, tags.null, tags.bool, tags.atom], color: "var(--ed-keyword)" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp, tags.character], color: "var(--ed-string)" },
  { tag: tags.comment, color: "var(--ed-comment)", fontStyle: "italic" },
  { tag: tags.number, color: "var(--ed-number)" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.definition(tags.function(tags.variableName))], color: "var(--ed-function)" },
  { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: "var(--ed-property)" },
  { tag: [tags.tagName, tags.angleBracket], color: "var(--ed-tag)" },
  { tag: tags.attributeName, color: "var(--ed-attribute)" },
  { tag: [tags.meta, tags.processingInstruction, tags.annotation], color: "var(--ed-meta)" },
  { tag: tags.heading, color: "var(--ed-heading)", fontWeight: "700" },
  { tag: [tags.link, tags.url], color: "var(--ed-attribute)", textDecoration: "underline" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.invalid, textDecoration: "underline wavy" },
]);

const THEME: Extension = EditorView.theme({
  // 긴 파일은 젯브레인처럼 칸 안에서 민다. 짧은 파일은 글 높이만큼만 차지한다
  "&": { maxHeight: "max(240px, calc(100dvh - 96px))", backgroundColor: "var(--ed-bg)", color: "var(--ed-fg)", fontSize: "13px" },
  // 포커스 링. 줄 번호 칸과 지금 줄 바탕에 가리지 않게 맨 위에 덧그린다
  "&.cm-focused": { outline: "none" },
  "&.cm-focused::after": { content: "''", position: "absolute", inset: "0", zIndex: "300", border: "2px solid var(--brand)", pointerEvents: "none" },
  // 글꼴의 이음 글자(=> 를 화살표 하나로 그리는 것)는 끈다. 적힌 글자 그대로 보여야 고칠 수 있다
  ".cm-scroller": { overflow: "auto", fontFamily: "var(--font-code)", fontVariantLigatures: "none", lineHeight: "1.6" },
  ".cm-content": { minHeight: "160px", padding: "8px 0", caretColor: "var(--ed-fg)" },
  ".cm-line": { padding: "0 12px 0 8px" },
  ".cm-cursor": { borderLeftColor: "var(--ed-fg)", borderLeftWidth: "2px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--ed-selection)" },
  ".cm-activeLine": { backgroundColor: "var(--ed-active-line)" },
  ".cm-gutters": { borderRight: "1px solid var(--ed-line)", backgroundColor: "var(--ed-gutter-bg)", color: "var(--ed-gutter-fg)" },
  ".cm-lineNumbers .cm-gutterElement": { minWidth: "40px", padding: "0 10px 0 8px", fontVariantNumeric: "tabular-nums" },
  // 줄마다 고친 때. 날짜와 이름은 GitHub 에서 온 값이라 데이터 색, 「고치는 중」은 화면 문구라 잉크 색이다
  ".cm-line-stamps": { borderRight: "1px solid var(--ed-line)", color: "var(--data)", fontSize: "12px", cursor: "pointer" },
  ".cm-line-stamps .cm-gutterElement": { boxSizing: "border-box", width: "192px", padding: "0 8px" },
  ".cm-line-stamp": { display: "flex", gap: "8px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  ".cm-line-stamp-author": { overflow: "hidden", fontFamily: "var(--font-sans)", textOverflow: "ellipsis" },
  ".cm-line-stamp-editing": { color: "var(--ink)", fontFamily: "var(--font-sans)" },
  // 최근에 고친 줄일수록 짙다. 가장 오래된 단계(0)는 칠하지 않는다
  ".cm-line-stamp-tone-1": { backgroundColor: "color-mix(in srgb, var(--brand) 5%, transparent)" },
  ".cm-line-stamp-tone-2": { backgroundColor: "color-mix(in srgb, var(--brand) 10%, transparent)" },
  ".cm-line-stamp-tone-3": { backgroundColor: "color-mix(in srgb, var(--brand) 15%, transparent)" },
  ".cm-line-stamp-tone-4": { backgroundColor: "color-mix(in srgb, var(--brand) 20%, transparent)" },
  // 편집 칸 맨 아래: 커서가 있는 줄을 마지막으로 고친 때, 고친 사람, 한 일
  ".cm-panels-bottom": { borderTop: "1px solid var(--line)", borderBottom: "0" },
  ".cm-line-stamp-detail": { display: "flex", flexWrap: "wrap", gap: "0 16px", padding: "6px 12px", fontSize: "13px", overflowWrap: "anywhere" },
  ".cm-activeLineGutter": { backgroundColor: "var(--ed-active-line)", color: "var(--ed-fg)" },
  // 이 이슈에서 바뀐 줄. 왼쪽 굵은 초록 줄과 옅은 초록 바탕
  ".cm-lineNumbers .cm-gutterElement.cm-line-mark": { backgroundColor: "var(--ok-soft)", boxShadow: "inset 4px 0 0 var(--ok)", color: "var(--ink)" },
  // 주소가 가리키는 줄. 바탕과 굵은 글자 둘로 알린다
  ".cm-lineNumbers .cm-gutterElement.cm-line-picked": {
    backgroundColor: "var(--brand-soft)", boxShadow: "inset 3px 0 0 var(--brand)", color: "var(--brand-ink)", fontWeight: "700",
  },
  "&.cm-focused .cm-matchingBracket, .cm-matchingBracket": { backgroundColor: "var(--ed-bracket)", color: "inherit" },
  ".cm-nonmatchingBracket": { backgroundColor: "transparent", textDecoration: "underline wavy" },
  ".cm-searchMatch": { backgroundColor: "var(--ed-match)", outline: "1px solid var(--ed-match-line)" },
  ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "var(--ed-selection)", outline: "2px solid var(--ed-match-line)" },
  // 찾기 칸. 대시보드의 칸과 버튼 모양을 그대로 쓴다
  ".cm-panels": { borderBottom: "1px solid var(--line)", backgroundColor: "var(--surface)", color: "var(--ink)", fontFamily: "var(--font-sans)" },
  ".cm-panel.cm-search": { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", padding: "8px 36px 8px 12px", fontSize: "13px" },
  ".cm-panel.cm-search br": { flexBasis: "100%", height: "0", content: "''" },
  ".cm-panel.cm-search label": { display: "inline-flex", alignItems: "center", gap: "4px", margin: "0", fontSize: "13px" },
  ".cm-panel.cm-search input[type=checkbox]": { margin: "0" },
  // "&.cm-editor" 를 붙여 CodeMirror 기본 밝은 테마(흰 바탕)보다 앞서게 한다. 어두운 화면에서 흰 바탕에 흰 글자가 되지 않는다
  "&.cm-editor .cm-textfield": {
    flex: "1 1 140px", minWidth: "0", margin: "0", border: "1px solid var(--line-strong)", backgroundColor: "var(--surface)", color: "var(--ink)", fontSize: "13px",
  },
  "&.cm-editor .cm-button": {
    margin: "0", border: "1px solid var(--line-strong)", backgroundColor: "var(--surface)", backgroundImage: "none", color: "var(--ink)", fontSize: "13px",
  },
  ".cm-panel.cm-search [name=close]": { top: "6px", right: "6px", width: "28px", height: "28px", padding: "0", border: "0", color: "var(--ink-2)", fontSize: "18px" },
  "@media (max-width: 600px)": {
    // 16px 보다 작은 입력 칸은 아이폰이 누를 때 화면을 확대한다
    "&": { fontSize: "16px" },
    "&.cm-editor .cm-textfield": { flexBasis: "100%", fontSize: "16px" },
    ".cm-lineNumbers .cm-gutterElement": { minWidth: "28px", padding: "0 6px 0 4px" },
    // 좁은 화면에서는 날짜만 적는다. 고친 사람은 편집 칸 아래의 기록에 있다
    ".cm-line-stamps .cm-gutterElement": { width: "auto", padding: "0 4px" },
    ".cm-line-stamp-author": { display: "none" },
  },
});

// 찾기 칸의 글
const PHRASES: Record<string, string> = {
  "Find": "찾을 글",
  "Replace": "바꿀 글",
  "next": "다음",
  "previous": "이전",
  "all": "모두 고르기",
  "match case": "대소문자 구분",
  "regexp": "정규식",
  "by word": "낱말 단위",
  "replace": "바꾸기",
  "replace all": "모두 바꾸기",
  "close": "찾기 닫기",
  "current match": "지금 찾은 곳",
  "on line": "줄",
  "replaced $ matches": "$곳을 바꿨어요",
  "replaced match on line $": "$번째 줄에서 바꿨어요",
};

class LineMark extends GutterMarker {
  constructor(readonly elementClass: string) {
    super();
  }
}
const MARKED: LineMark = new LineMark("cm-line-mark");
const PICKED: LineMark = new LineMark("cm-line-picked");

// 줄 번호 칸에 초록 줄과 가리킨 줄을 그린다. 글이 바뀌어 그 줄이 없어졌으면 그리지 않는다
function lineMarks(markedLines: ReadonlySet<number>, picked: LineRange | null): Extension {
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
function lock(readOnly: boolean): Extension {
  // 읽기 전용일 때는 휴대폰의 화면 키보드를 올리지 않는다(inputmode). 포커스와 글 고르기는 그대로 된다
  return [EditorState.readOnly.of(readOnly), EditorView.contentAttributes.of({ "aria-readonly": String(readOnly), ...(readOnly ? { inputmode: "none" } : {}) })];
}

// 바깥(다른 탭, 「되돌리기」)에서 온 글로 바꾼 것이라는 표시. 이 변경은 onChange 로 되돌려 보내지 않는다
const fromOutside = Annotation.define<boolean>();

// 바깥에서 온 글로 맞춘다. 달라진 가운데 토막만 바꿔서 커서와 화면 자리가 가능한 한 그대로 남는다
function replaceDoc(view: EditorView, value: string, undo: Compartment): void {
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

interface Cursor {
  readonly line: number;
  readonly column: number;
}

// Esc 를 누른 뒤 Tab 이 편집 칸에서 나가기로 쓰이는 시간. CodeMirror 가 정한 값(2초)과 같다
const LEAVE_MS: number = 2000;

/**
 * 줄 번호가 붙은 편집 칸입니다. 파일을 보는 것과 고치는 것이 이 칸 하나예요. 고칠 수 없을 때는 같은 칸이 읽기 전용이 돼요.
 * CodeMirror 6 으로 그려요: 문법 색칠, 지금 줄 강조, 짝 괄호, 찾기(Ctrl/Cmd+F), 되돌리기가 돼요. 긴 줄은 꺾지 않고 칸 안에서 옆으로 밀어요.
 * 이 파일은 CodeMirror 를 함께 싣고 있어서, 쓰는 화면이 lazy 로 불러요.
 *
 * Tab 은 들여쓰기입니다. 키보드로 칸에서 나가려면 Esc 를 누른 뒤 2초 안에 Tab 을 눌러요(CodeMirror 의 길). Shift+Tab 은 늘 앞 칸으로 가요.
 * 글을 고른 뒤 Shift+Tab 을 누르면 바로 앞의 「Claude 에게 요청하기」 버튼이에요.
 *
 * ponytail: 자동 완성, 접기, 여러 커서 단축키 안내는 없다. Shift+Tab 은 내어쓰기로 쓰지 않는다(고른 글을 둔 채 요청 버튼으로 가는 길이라서. 내어쓰기는 Ctrl/Cmd+[ )
 */
export function CodeEditor({ label, path, value, indent, onChange, readOnly, markedLines, picked, jumpKey, onAsk, lineHistory, children }: CodeEditorProps): JSX.Element {
  const hintId: string = useId();
  const keysId: string = useId();
  const frameRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const askRef = useRef<HTMLButtonElement>(null);
  // 편집 칸은 한 번만 만든다. 그 안에서 부르는 것들은 늘 가장 최근 값을 본다
  const onChangeRef = useRef<(value: string) => void>(onChange);
  const valueRef = useRef<string>(value);
  // 편집 칸이 마지막으로 올려 보낸 글. 같은 글이 value 로 돌아오면 견줄 것도 없다(긴 파일에서 글자마다 통째로 견주지 않는다)
  const sentRef = useRef<string>(value);
  const lockRef = useRef<Compartment>(new Compartment());
  const marksRef = useRef<Compartment>(new Compartment());
  const languageRef = useRef<Compartment>(new Compartment());
  const historyRef = useRef<Compartment>(new Compartment());
  const stampsRef = useRef<Compartment>(new Compartment());
  // Esc 를 누른 바로 뒤. 이때의 Tab 은 들여쓰기가 아니라 다음 칸으로 가기다
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  // 요청 버튼이 맡길 줄. 편집 칸에서 고른 글이 걸친 줄이거나, 주소가 가리키는 줄이다
  const [selected, setSelected] = useState<LineRange>(picked ?? { start: 1, end: 1 });
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const language: CodeLanguage | null = languageOfPath(path);
  // 색칠할 언어 묶음을 받았는지. 받지 못하면 색칠 없이 보여 준다
  const [isColored, setIsColored] = useState<boolean>(false);

  // 한글처럼 조합해서 넣는 글자를 치는 동안에는 바깥 글로 덮지 않는다(조합이 깨진다). 조합이 끝나면 맞춘다
  function syncValue(): void {
    const view: EditorView | null = viewRef.current;
    if (view !== null && valueRef.current !== sentRef.current && !view.composing) {
      sentRef.current = valueRef.current;
      replaceDoc(view, valueRef.current, historyRef.current);
    }
  }
  const syncRef = useRef<() => void>(syncValue);
  // 그린 뒤에 가장 최근 값으로 맞춘다. 이 값을 읽는 아래 effect 들보다 먼저 돌게 맨 앞에 둔다
  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = value;
    syncRef.current = syncValue;
  });

  useEffect(() => {
    const frame: HTMLDivElement | null = frameRef.current;
    if (frame === null) {
      return;
    }
    const insertIndent: KeyBinding = {
      key: "Tab",
      // 읽기 전용이면 Tab 을 잡지 않는다(다음 칸으로 간다). 여러 줄을 골랐으면 고른 글을 지우지 않고 그 줄들을 한 칸씩 들인다
      run: (view: EditorView): boolean => {
        if (view.state.readOnly) {
          return false;
        }
        if (view.state.selection.ranges.some((range) => !range.empty)) {
          return indentMore(view);
        }
        view.dispatch(view.state.replaceSelection(view.state.facet(indentUnit)), { scrollIntoView: true, userEvent: "input" });
        return true;
      },
    };
    const report = (update: ViewUpdate): void => {
      if (update.docChanged && !update.transactions.some((transaction: Transaction) => transaction.annotation(fromOutside) === true)) {
        sentRef.current = update.state.doc.toString();
        onChangeRef.current(sentRef.current);
      }
      if (update.docChanged || update.selectionSet) {
        const { from, to, head } = update.state.selection.main;
        const range: LineRange = rangeOfSelection(update.state.doc, from, to);
        // 커서만 옮겨도 불린다. 줄이 그대로면 다시 그리지 않는다
        setSelected((old: LineRange) => (old.start === range.start && old.end === range.end ? old : range));
        const line = update.state.doc.lineAt(head);
        setCursor((old: Cursor) => (old.line === line.number && old.column === head - line.from + 1 ? old : { line: line.number, column: head - line.from + 1 }));
      }
    };
    const view: EditorView = new EditorView({
      parent: frame,
      state: EditorState.create({
        doc: valueRef.current,
        extensions: [
          // 줄 번호보다 앞에 둬야 줄 번호 왼쪽에 그려진다
          stampsRef.current.of([]),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          drawSelection(),
          historyRef.current.of(history()),
          bracketMatching(),
          closeBrackets(),
          indentOnInput(),
          search({ top: true }),
          syntaxHighlighting(HIGHLIGHT),
          THEME,
          EditorState.tabSize.of(2),
          EditorState.phrases.of(PHRASES),
          indentUnit.of(indent),
          keymap.of([insertIndent, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
          EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": `${hintId} ${keysId}` }),
          EditorView.updateListener.of(report),
          // 조합이 끝난 뒤 CodeMirror 가 제 글을 정리할 틈을 주고 맞춘다
          EditorView.domEventHandlers({ compositionend: (): void => { window.setTimeout((): void => syncRef.current(), 100); } }),
          lockRef.current.of(lock(readOnly)),
          marksRef.current.of(lineMarks(markedLines, picked)),
          languageRef.current.of([]),
        ],
      }),
    });
    viewRef.current = view;
    sentRef.current = valueRef.current;
    let isGone: boolean = false;
    if (language !== null) {
      LANGUAGE_LOADERS[language]().then((support: Extension): void => {
        if (!isGone) {
          view.dispatch({ effects: languageRef.current.reconfigure(support) });
          setIsColored(true);
        }
      // ponytail: 언어 묶음을 받지 못하면(배포가 바뀐 직후 등) 알리지 않고 색칠 없이 보여 준다. 고치는 데는 지장이 없다
      }).catch((): void => undefined);
    }
    return (): void => {
      isGone = true;
      view.destroy();
      viewRef.current = null;
    };
    // 편집 칸은 파일마다 한 번 만든다(쓰는 쪽이 key 로 파일을 가른다). 바뀌는 값은 아래 effect 들이 맞춘다
  }, []);

  // 읽기 전용이 바뀔 때도 맞춘다: 잠기는 사이에 친 글을 쓰는 쪽이 버렸으면 편집 칸도 그 글을 버린다
  useEffect(syncValue, [value, readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: lockRef.current.reconfigure(lock(readOnly)) });
  }, [readOnly]);

  const pickedStart: number | undefined = picked?.start;
  const pickedEnd: number | undefined = picked?.end;
  useEffect(() => {
    viewRef.current?.dispatch({ effects: marksRef.current.reconfigure(lineMarks(markedLines, picked)) });
  }, [markedLines, pickedStart, pickedEnd]);

  const stampRanges: readonly LineHistoryRange[] | undefined = lineHistory !== null && lineHistory.isOn ? lineHistory.ranges : undefined;
  const stampOriginal: string = lineHistory?.original ?? "";
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: stampsRef.current.reconfigure(stampRanges === undefined || stampRanges.length === 0 ? [] : lineHistoryGutter(stampOriginal, stampRanges)),
    });
  }, [stampRanges, stampOriginal]);

  useEffect(() => {
    const view: EditorView | null = viewRef.current;
    if (jumpKey === undefined || view === null) {
      return;
    }
    if (pickedStart === undefined || pickedEnd === undefined || pickedEnd > view.state.doc.lines) {
      frameRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    const head: number = view.state.doc.line(pickedStart).from;
    // 편집 칸의 글은 고르지 않는다. 고른 채로 글자를 누르면 그 줄들이 지워진다. 포커스는 요청 버튼에, 버튼이 없으면 그 줄 머리의 커서에 둔다
    if (askRef.current === null) {
      view.focus();
      view.dispatch({ selection: { anchor: head }, effects: EditorView.scrollIntoView(head, { y: "center" }) });
    } else {
      askRef.current.focus({ preventScroll: true });
      view.dispatch({ effects: EditorView.scrollIntoView(head, { y: "center" }) });
    }
    setSelected({ start: pickedStart, end: pickedEnd });
  }, [jumpKey, pickedStart, pickedEnd]);

  useEffect(() => {
    if (!isLeaving) {
      return;
    }
    const timer: number = window.setTimeout((): void => setIsLeaving(false), LEAVE_MS);
    return (): void => window.clearTimeout(timer);
  }, [isLeaving]);

  // CodeMirror 는 Esc 뒤 2초 동안 Tab 을 잡지 않는다. 여기서는 그 사실을 낭독기에 알리기만 한다.
  // Esc 를 CodeMirror 단축키(고른 글 풀기, 찾기 닫기)가 써 버렸으면(defaultPrevented) 나가기가 시작되지 않으므로 알리지 않는다
  function announceLeaving(event: KeyboardEvent<HTMLDivElement>): void {
    const isInText: boolean = event.target instanceof Element && event.target.closest(".cm-content") !== null;
    if (event.key === "Escape") {
      setIsLeaving(isInText && !readOnly && !event.defaultPrevented);
    } else if (event.key !== "Shift") {
      setIsLeaving(false);
    }
  }

  return (
    <div>
      <div id={hintId} className={styles.notes}>
        {children}
      </div>
      {/* 늘 보일 필요는 없어 접어 둔다. 접혀 있어도 편집 칸의 설명(aria-describedby)으로는 읽힌다 */}
      <details className={styles.keys}>
        <summary>키보드로 쓰는 법</summary>
        <p id={keysId} className={styles.hint}>
          {readOnly ? null : (
            <>
              <kbd>Tab</kbd> 키는 들여쓰기예요. 이 칸에서 나가려면 <kbd>Esc</kbd> 를 누르고 2초 안에 <kbd>Tab</kbd> 을 눌러 주세요.
              글을 골랐거나 찾기 칸이 열려 있으면 <kbd>Esc</kbd> 를 한 번 더 눌러요.{" "}
            </>
          )}
          글을 찾으려면 편집 칸에서 <kbd>Ctrl</kbd>+<kbd>F</kbd>(맥은 <kbd>⌘</kbd>+<kbd>F</kbd>)를 눌러요.
        </p>
      </details>
      <p className="sr-only" role="status">{isLeaving ? "이제 Tab 을 누르면 편집 칸에서 나가요." : ""}</p>
      {lineHistory === null ? null : (
        <div className={styles.history}>
          <label>
            <input type="checkbox" checked={lineHistory.isOn} onChange={lineHistory.onToggle} />
            줄마다 고친 때 보기
          </label>
          {!lineHistory.isOn ? null : lineHistory.error !== null ? (
            <p role="alert">
              줄마다 고친 때를 읽지 못했어요. {getErrorMessage(lineHistory.error)}{" "}
              <button type="button" onClick={lineHistory.onRetry}>다시 읽기</button>
            </p>
          ) : (
            <p role="status">
              {lineHistory.ranges === undefined
                ? "고친 때를 읽는 중이에요."
                : lineHistory.ranges.length === 0
                  ? "이 파일에서는 고친 기록을 찾지 못했어요."
                  : "줄 번호 왼쪽이 마지막으로 고친 날짜예요. 짙을수록 최근이고, 날짜를 누르면 아래에 자세히 나와요."}
            </p>
          )}
        </div>
      )}
      {onAsk === null ? null : (
        // 편집 칸 바로 앞이라 Shift+Tab 한 번으로 닿는다
        <p className={styles.ask}>
          <button ref={askRef} type="button" onClick={(): void => onAsk(selected)}>
            Claude 에게 {rangeLabel(selected)} 수정 요청
          </button>
          <span>
            맡길 줄을 끌어서 고른 뒤 눌러요.
            <span className="sr-only"> 키보드로는 편집 칸에서 Shift 와 화살표 키로 고른 뒤 Shift+Tab 을 눌러 이 버튼으로 와요.</span>
          </span>
        </p>
      )}
      <div ref={frameRef} className={styles.frame} onKeyDown={announceLeaving} onBlur={(): void => setIsLeaving(false)} />
      {/* 젯브레인의 아래쪽 상태 줄처럼 커서 자리와 언어를 적는다. 커서를 옮길 때마다 바뀌므로 낭독기에 알리지는 않는다 */}
      <p className={styles.status}>
        <span>줄 <span className="data">{cursor.line}</span>, 칸 <span className="data">{cursor.column}</span></span>
        <span>{language !== null && isColored ? LANGUAGE_LABEL[language] : "일반 글"}</span>
        {readOnly ? <span>읽기 전용</span> : null}
      </p>
    </div>
  );
}
