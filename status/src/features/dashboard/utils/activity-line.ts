// Claude 의 말(💬) 줄 표시
const SAY_MARK: string = "💬";
// 말 머리에 붙은 마크다운 표시: "## ", "- ", "* ", "> ", "1. "
const LEADING_MARKDOWN: RegExp = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
// 말 가운데의 제목·목록 표시. 엔진이 여러 줄을 한 줄로 이어 붙여 " ## 제목", " - 항목", " 1. 항목" 처럼 남는다.
// 제목은 어디서든, "-" "*" "+" 는 양쪽이 숫자가 아닐 때("3 - 1" 은 둔다), "1." 은 문장이 끝난 뒤에서만("버전 2. 다음" 은 둔다) 본다
const INLINE_MARKDOWN: RegExp = /\s+#{1,6}\s+|(?<!\d)\s+[-*+]\s+(?!\d)|(?<=[.!?:요다])\s+\d+\.\s+/g;
const BOLD: RegExp = /(\*\*|__)(.+?)\1/g;
const BACKTICK: RegExp = /`/g;
const REPEATED_DOT: RegExp = /(?:\s*·\s*)+/g;

/**
 * 💬 줄의 마크다운 표시를 걷어 냅니다. 로그는 마크다운으로 그리지 않아 표시가 그대로 보이기 때문이에요.
 * 머리의 표시는 지우고, 가운데의 제목·목록 표시는 " · " 로 바꾸고, 굵게와 백틱은 글만 남겨요.
 *
 * @param line - 활동 코멘트의 한 줄.
 * @returns 💬 줄이면 걷어 낸 줄, 아니면 받은 줄 그대로.
 */
export function plainActivityLine(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  const said: string = line
    .slice(SAY_MARK.length)
    .trimStart()
    .replace(LEADING_MARKDOWN, "")
    .replace(INLINE_MARKDOWN, " · ")
    .replace(BOLD, "$2")
    .replace(BACKTICK, "")
    .replace(REPEATED_DOT, " · ")
    .trim();
  return `${SAY_MARK} ${said}`;
}
