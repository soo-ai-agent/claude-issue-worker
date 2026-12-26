import type { Turn } from "@/types/turn";

export interface IssueDraft {
  readonly title: string;
  readonly body: string;
}

const DRAFT: RegExp = /<issue>\s*#\s+(.+)\n([\s\S]*?)<\/issue>/g;

export function draftOfReply(reply: string): IssueDraft | null {
  const matches: RegExpMatchArray[] = [...reply.matchAll(DRAFT)];
  const last: RegExpMatchArray | undefined = matches.at(-1);
  if (last === undefined) {
    return null;
  }
  return { title: last[1].trim(), body: last[2].trim() };
}

export function chatTextOfReply(reply: string): string {
  return reply.replace(DRAFT, "").replace(/\n{3,}/g, "\n\n").trim();
}

const CURRENT_MARK: string = "\n\n<current-issue>";

export function withCurrentDraft(message: string, draft: IssueDraft): string {
  if (draft.title.trim() === "" && draft.body.trim() === "") {
    return message;
  }
  return `${message}${CURRENT_MARK}\n# ${draft.title.trim()}\n${draft.body.trim()}\n</current-issue>`;
}

export function spokenPart(prompt: string): string {
  return prompt.split(CURRENT_MARK)[0];
}

export interface ReceivedDraft {
  readonly draft: IssueDraft;
  readonly run: number;
  readonly at: string;
}

export function lastDraftOfTurns(turns: readonly Turn[]): ReceivedDraft | null {
  for (const turn of turns.toReversed()) {
    const draft: IssueDraft | null = draftOfReply(turn.reply);
    if (draft !== null) {
      return { draft: draft, run: turn.run, at: turn.at };
    }
  }
  return null;
}
