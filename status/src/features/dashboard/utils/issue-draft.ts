import type { Turn } from "@/types/turn";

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

/** 대화창에 보일 말입니다. 초안 블록은 오른쪽에 따로 보이므로 뺍니다. 빈 줄이 겹치지 않게 줄입니다. */
export function chatTextOfReply(reply: string): string {
  return reply.replace(DRAFT, "").replace(/\n{3,}/g, "\n\n").trim();
}

const CURRENT_MARK: string = "\n\n<current-issue>";

/**
 * 보낼 말 끝에 지금 보이는 초안을 붙입니다. 앞선 답은 잘려 넘어가고 사람이 초안을 직접 고쳤을 수 있어,
 * Claude 가 고칠 때 이 초안을 바탕으로 하게 합니다.
 */
export function withCurrentDraft(message: string, draft: IssueDraft): string {
  if (draft.title.trim() === "" && draft.body.trim() === "") {
    return message;
  }
  return `${message}${CURRENT_MARK}\n# ${draft.title.trim()}\n${draft.body.trim()}\n</current-issue>`;
}

/** 대화창에는 사람이 쓴 말만 보입니다. */
export function spokenPart(prompt: string): string {
  return prompt.split(CURRENT_MARK)[0];
}

/** 답에 담겨 온 초안과, 그 답을 쓴 실행과 때입니다. */
export interface ReceivedDraft {
  readonly draft: IssueDraft;
  readonly run: number;
  readonly at: string;
}

/** 대화에서 가장 나중에 받은 초안입니다. 받은 적이 없으면 null 이에요. */
export function lastDraftOfTurns(turns: readonly Turn[]): ReceivedDraft | null {
  for (const turn of turns.toReversed()) {
    const draft: IssueDraft | null = draftOfReply(turn.reply);
    if (draft !== null) {
      return { draft: draft, run: turn.run, at: turn.at };
    }
  }
  return null;
}
