export interface IssueDraft {
  readonly title: string;
  readonly body: string;
}

const DRAFT: RegExp = /<issue>\s*#\s+(.+)\n([\s\S]*?)<\/issue>/g;

/**
 * 에이전트 답에서 마지막 초안을 꺼냅니다.
 *
 * @returns 초안. 답에 <issue> 블록이 없으면 null 입니다.
 */
export function draftOfReply(reply: string): IssueDraft | null {
  const matches: RegExpMatchArray[] = [...reply.matchAll(DRAFT)];
  const last: RegExpMatchArray | undefined = matches.at(-1);
  if (last === undefined) {
    return null;
  }
  return { title: last[1].trim(), body: last[2].trim() };
}

/** 대화창에 보일 말입니다. 초안 블록은 오른쪽에 따로 보이므로 짧은 안내로 바꿉니다. */
export function chatTextOfReply(reply: string): string {
  return reply.replace(DRAFT, "(초안을 오른쪽에 적었어요)").trim();
}
