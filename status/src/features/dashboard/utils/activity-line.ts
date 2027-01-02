// 엔진(shared/claude-log.ts)이 Claude 의 말 앞에 붙이는 글자와 같아야 한다
const SAY_MARK: string = "💬";

// 맞는 예: "## ", "- ", "> ", "1. "
const LEADING_MARKDOWN: RegExp = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
// 맞는 예: "끝났어요 ## 바꾼 것" 의 " ## "
const HEADING_IN_LINE: RegExp = /\s+#{1,6}\s+/;
// 맞는 예: "화면 - 테스트" 의 " - ". 뺄셈인 "3 - 1" 은 맞지 않는다
const BULLET_IN_LINE: RegExp = /(?<!\d)\s+[-*+]\s+(?!\d)/;
// 맞는 예: "했어요 1. 정리" 의 " 1. ". "버전 2. 다음" 은 맞지 않는다
const NUMBER_AFTER_SENTENCE: RegExp = /(?<=[.!?:요다])\s+\d+\.\s+/;
// 하나씩 바꾸면 앞에서 바꾼 자리가 다시 걸리므로 한 번에 찾는다
const MARKDOWN_IN_LINE: RegExp = new RegExp(`${HEADING_IN_LINE.source}|${BULLET_IN_LINE.source}|${NUMBER_AFTER_SENTENCE.source}`, "g");
// 맞는 예: "**중요**", "__중요__"
const BOLD: RegExp = /(\*\*|__)(.+?)\1/g;
const REPEATED_DOT: RegExp = /(?:\s*·\s*)+/g;

export function removeActivityMarkdown(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  let spokenText: string = line.slice(SAY_MARK.length).trimStart();
  spokenText = spokenText.replace(LEADING_MARKDOWN, "");
  spokenText = spokenText.replace(MARKDOWN_IN_LINE, " · ");
  spokenText = spokenText.replace(BOLD, "$2");
  spokenText = spokenText.replaceAll("`", "");
  spokenText = spokenText.replace(REPEATED_DOT, " · ");
  return `${SAY_MARK} ${spokenText.trim()}`;
}
