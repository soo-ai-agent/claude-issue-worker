import type { Turn } from "@/types/turn";

export interface IssueDraft {
  readonly title: string;
  readonly body: string;
}

const DRAFT_BLOCK: RegExp = /<issue>\s*#\s+(.+)\n([\s\S]*?)<\/issue>/g;

export function findDraftInReply(reply: string): IssueDraft | null {
  const matches: RegExpMatchArray[] = [...reply.matchAll(DRAFT_BLOCK)];
  const last: RegExpMatchArray | undefined = matches.at(-1);
  if (last === undefined) {
    return null;
  }
  return { title: last[1].trim(), body: last[2].trim() };
}

export function removeDraftFromReply(reply: string): string {
  return reply.replace(DRAFT_BLOCK, "").replace(/\n{3,}/g, "\n\n").trim();
}

const CURRENT_DRAFT_START: string = "\n\n<current-issue>";

export function addCurrentDraft(message: string, draft: IssueDraft): string {
  if (draft.title.trim() === "" && draft.body.trim() === "") {
    return message;
  }
  return `${message}${CURRENT_DRAFT_START}\n# ${draft.title.trim()}\n${draft.body.trim()}\n</current-issue>`;
}

export function removeCurrentDraft(prompt: string): string {
  return prompt.split(CURRENT_DRAFT_START)[0];
}

export interface ReceivedDraft {
  readonly draft: IssueDraft;
  readonly runId: number;
  readonly receivedAt: string;
}

export function findLastDraft(turns: readonly Turn[]): ReceivedDraft | null {
  for (const turn of turns.toReversed()) {
    const draft: IssueDraft | null = findDraftInReply(turn.reply);
    if (draft !== null) {
      return { draft: draft, runId: turn.run, receivedAt: turn.at };
    }
  }
  return null;
}
