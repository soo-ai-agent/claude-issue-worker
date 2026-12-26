import { HighlightStyle } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";

// 색은 styles.css 의 --ed-* 변수다. 화면 테마(밝게/어둡게)가 바뀌면 변수 값이 바뀌어 편집 칸도 따라 바뀐다
export const HIGHLIGHT: HighlightStyle = HighlightStyle.define([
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

export const THEME: Extension = EditorView.theme({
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
export const PHRASES: Record<string, string> = {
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
