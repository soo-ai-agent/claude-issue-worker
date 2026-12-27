import type { Turn } from "@/types/shared";

export interface IssueDraft {
  title: string;
  body: string;
}

export interface ReceivedDraft {
  draft: IssueDraft;
  runId: number;
  receivedAt: string;
}

// Claude 는 답 안에 초안을 이렇게 적는다: "<issue>\n# 제목\n본문\n</issue>"
const DRAFT_BLOCK = /<issue>\s*#\s+(.+)\n([\s\S]*?)<\/issue>/g;
const THREE_OR_MORE_NEWLINES = /\n{3,}/g;

// 보내는 말 뒤에 지금 초안을 이 표시로 이어 붙인다
const CURRENT_DRAFT_START = "\n\n<current-issue>";

// 가장 나중에 받은 초안
export function findLastDraft(turns: Turn[]): ReceivedDraft | null {
  for (const turn of turns.toReversed()) {
    const draft = findDraftInReply(turn.reply);
    if (draft !== null) {
      return { draft, runId: turn.run, receivedAt: turn.at };
    }
  }
  return null;
}

export function findDraftInReply(reply: string): IssueDraft | null {
  const lastMatch = [...reply.matchAll(DRAFT_BLOCK)].at(-1);
  if (lastMatch === undefined) {
    return null;
  }
  const [, title, body] = lastMatch;
  return { title: title.trim(), body: body.trim() };
}

export function removeDraftFromReply(reply: string): string {
  const said = reply.replace(DRAFT_BLOCK, "");
  return said.replace(THREE_OR_MORE_NEWLINES, "\n\n").trim();
}

export function addCurrentDraft(message: string, draft: IssueDraft): string {
  const title = draft.title.trim();
  const body = draft.body.trim();
  if (title === "" && body === "") {
    return message;
  }
  return `${message}${CURRENT_DRAFT_START}\n# ${title}\n${body}\n</current-issue>`;
}

export function removeCurrentDraft(prompt: string): string {
  return prompt.split(CURRENT_DRAFT_START)[0];
}
