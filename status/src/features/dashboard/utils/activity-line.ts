// Claude 가 한 말은 이 표시로 시작한다. 예: "💬 ## 계획"
const SAY_MARK = "💬";

// 줄 맨 앞의 표시. 맞는 예: "## ", "- ", "> ", "1. "
const LEADING_MARKDOWN = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
// 줄 가운데의 제목 표시. 맞는 예: "끝났어요 ## 바꾼 것" 의 " ## "
const HEADING_IN_LINE = /\s+#{1,6}\s+/;
// 줄 가운데의 목록 표시. 맞는 예: "화면 - 테스트" 의 " - ". 뺄셈인 "3 - 1" 은 맞지 않는다
const BULLET_IN_LINE = /(?<!\d)\s+[-*+]\s+(?!\d)/;
// 문장 끝 뒤의 번호. 맞는 예: "했어요 1. 정리" 의 " 1. ". "버전 2. 다음" 은 맞지 않는다
const NUMBER_AFTER_SENTENCE = /(?<=[.!?:요다])\s+\d+\.\s+/;
// 위의 셋 가운데 하나. 하나씩 바꾸면 앞에서 바꾼 자리가 다시 걸리므로 한 번에 찾는다
const MARKDOWN_IN_LINE = new RegExp(
  `${HEADING_IN_LINE.source}|${BULLET_IN_LINE.source}|${NUMBER_AFTER_SENTENCE.source}`,
  "g",
);
// 굵은 글씨. 맞는 예: "**중요**", "__중요__"
const BOLD = /(\*\*|__)(.+?)\1/g;
const REPEATED_DOT = /(?:\s*·\s*)+/g;

// Claude 가 한 말에서 마크다운 표시를 지워 한 줄 글로 만든다
export function removeActivityMarkdown(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  let said = line.slice(SAY_MARK.length).trimStart();
  said = said.replace(LEADING_MARKDOWN, "");
  said = said.replace(MARKDOWN_IN_LINE, " · ");
  said = said.replace(BOLD, "$2");
  said = said.replaceAll("`", "");
  said = said.replace(REPEATED_DOT, " · ");
  return `${SAY_MARK} ${said.trim()}`;
}
