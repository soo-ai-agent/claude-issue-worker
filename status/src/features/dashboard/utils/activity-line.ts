const SAY_MARK: string = "💬";
const LEADING_MARKDOWN: RegExp = /^(?:#{1,6}\s+|[-*+]\s+|>\s*|\d+\.\s+)+/;
const INLINE_MARKDOWN: RegExp = /\s+#{1,6}\s+|(?<!\d)\s+[-*+]\s+(?!\d)|(?<=[.!?:요다])\s+\d+\.\s+/g;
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
    .replace(INLINE_MARKDOWN, " · ")
    .replace(BOLD, "$2")
    .replace(BACKTICK, "")
    .replace(REPEATED_DOT, " · ")
    .trim();
  return `${SAY_MARK} ${said}`;
}
