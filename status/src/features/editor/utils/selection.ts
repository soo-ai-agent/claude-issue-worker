import type { LineRange } from "@/features/dashboard/utils/code-request";

const lineAt = (text: string, offset: number): number => text.slice(0, offset).split("\n").length;

/**
 * 편집 칸에서 고른 글이 걸친 줄의 범위입니다. 고른 글이 없으면 커서가 있는 줄이에요.
 *
 * @param text - 편집 칸의 글. 줄 끝은 \n.
 * @param start - 고른 글의 첫 글자 위치(textarea 의 selectionStart).
 * @param end - 고른 글의 끝 위치(selectionEnd).
 */
export function rangeOfSelection(text: string, start: number, end: number): LineRange {
  // 파일 끝의 줄바꿈 뒤에 보이는 빈 줄은 파일의 줄이 아니다
  const last: number = text.replace(/\n$/, "").split("\n").length;
  const first: number = Math.min(lineAt(text, start), last);
  // 줄 머리에서 끝난 선택은 그 줄을 고른 것이 아니다(세 줄을 끌어 고르면 끝이 넷째 줄 머리에 온다)
  const endLine: number = lineAt(text, end > start && text[end - 1] === "\n" ? end - 1 : end);
  return { start: first, end: Math.max(first, Math.min(endLine, last)) };
}

/** 줄 범위를 편집 칸의 글자 위치 [시작, 끝]으로 바꿉니다. 그 줄이 없으면 null 이에요. */
export function selectionOfRange(text: string, range: LineRange): [number, number] | null {
  const lines: string[] = text.split("\n");
  if (range.end > lines.length) {
    return null;
  }
  const offsetOf = (count: number): number => lines.slice(0, count).join("\n").length;
  return [range.start === 1 ? 0 : offsetOf(range.start - 1) + 1, offsetOf(range.end)];
}
