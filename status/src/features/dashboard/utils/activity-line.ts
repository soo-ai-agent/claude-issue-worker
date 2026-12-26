const SAY_MARK: string = "💬";
const LEADING_MARKDOWN: RegExp = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
const HEADING_IN_LINE: RegExp = /\s+#{1,6}\s+/;
const BULLET_NOT_BETWEEN_NUMBERS: RegExp = /(?<!\d)\s+[-*+]\s+(?!\d)/;
const NUMBER_AFTER_SENTENCE: RegExp = /(?<=[.!?:요다])\s+\d+\.\s+/;
const MARKDOWN_IN_LINE: RegExp = new RegExp(`${HEADING_IN_LINE.source}|${BULLET_NOT_BETWEEN_NUMBERS.source}|${NUMBER_AFTER_SENTENCE.source}`, "g");
const BOLD: RegExp = /(\*\*|__)(.+?)\1/g;
const BACKTICK: RegExp = /`/g;
const REPEATED_DOT: RegExp = /(?:\s*·\s*)+/g;

export function removeActivityMarkdown(line: string): string {
  if (!line.startsWith(SAY_MARK)) {
    return line;
  }
  const said: string = line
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
