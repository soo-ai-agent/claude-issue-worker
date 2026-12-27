const SAY_MARK = "💬";
const LEADING_MARKDOWN = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
const HEADING_IN_LINE = /\s+#{1,6}\s+/;
const BULLET_NOT_BETWEEN_NUMBERS = /(?<!\d)\s+[-*+]\s+(?!\d)/;
const NUMBER_AFTER_SENTENCE = /(?<=[.!?:요다])\s+\d+\.\s+/;
const MARKDOWN_IN_LINE = new RegExp(
  `${HEADING_IN_LINE.source}|${BULLET_NOT_BETWEEN_NUMBERS.source}|${NUMBER_AFTER_SENTENCE.source}`,
  "g",
);
const BOLD = /(\*\*|__)(.+?)\1/g;
const BACKTICK = /`/g;
const REPEATED_DOT = /(?:\s*·\s*)+/g;

export function removeActivityMarkdown(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  const said = line
    .slice(SAY_MARK.length)
    .trimStart()
    .replace(LEADING_MARKDOWN, "")
    .replace(MARKDOWN_IN_LINE, " · ")
    .replace(BOLD, "$2")
    .replace(BACKTICK, "")
    .replace(REPEATED_DOT, " · ")
    .trim();
  return `${SAY_MARK} ${said}`;
}
