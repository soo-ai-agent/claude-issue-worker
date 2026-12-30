import { type IssueCard, Stage } from "@/features/dashboard/types";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { readPromptOptions } from "@/features/prompt/utils/prompt-options";
import { makeStageSentence } from "@/features/dashboard/utils/stage";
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
// 새 대화의 첫 말 뒤에 이슈 목록을 이 표시로 이어 붙인다.
// 엔진의 workspace/issue-draft-prompt.md 가 같은 이름(<repo-issues>)으로 읽는다
const ISSUE_LIST_START = "\n\n<repo-issues>";
const RECENT_CLOSED_COUNT = 10;

// 「새 이슈」의 추천 칩과 추천 주소가 입력 칸에 넣어 주는 말.
// 엔진이 첫 말의 첫 줄을 대화 제목으로 쓰므로(workspace/thread.js) 한 줄로 둔다
export const RECOMMEND_REQUEST = "다음에 무엇을 개발하면 좋을지 추천해 주세요.";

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

// 초안 대화의 Claude 는 이슈를 읽지 못한다. 이미 있는 일을 또 권하지 않게 읽어 둔 이슈를 글로 적어 준다.
// 열린 이슈에는 「지금」 띠와 같은 문장을, 닫힌 이슈에는 제목만 적는다
export function makeIssueList(
  cards: IssueCard[],
  personGuides: Map<number, PersonGuideWithReason>,
): string {
  const openCards = cards.filter((card) => card.state.stage !== Stage.CLOSED);
  const closedCards = cards.filter((card) => card.state.stage === Stage.CLOSED);
  const openLines = openCards.map((card) => {
    const { number, title } = card.issue;
    const guide = personGuides.get(number)?.guide;
    const sentence = guide?.whatHappened ?? makeStageSentence(card.state);
    return `- #${number} ${title} — ${sentence}`;
  });
  const recentClosedCards = closedCards.slice(0, RECENT_CLOSED_COUNT);
  const closedLines = recentClosedCards.map(
    (card) => `- #${card.issue.number} ${card.issue.title}`,
  );
  const openPart = makeListPart("열린 이슈:", openLines);
  const closedPart = makeListPart("최근 닫힌 이슈:", closedLines);
  return `${openPart}\n${closedPart}`;
}

// 빈 쪽은 「없음」이라고 적는다. 비워 두면 Claude 가 이슈가 없는지 목록이 잘렸는지 모른다
function makeListPart(name: string, lines: string[]): string {
  const body = lines.length === 0 ? "- 없음" : lines.join("\n");
  return `${name}\n${body}`;
}

export function addIssueList(message: string, issueList: string): string {
  if (issueList === "") {
    return message;
  }
  return `${message}${ISSUE_LIST_START}\n${issueList}\n</repo-issues>`;
}

// 보낸 글에서 사람이 한 말만 남긴다. 뒤에 붙인 고른 모델을 떼고, 이슈 목록과 초안 가운데 먼저 나오는 곳에서 자른다
export function removeAttachments(prompt: string): string {
  const { text } = readPromptOptions(prompt);
  const beforeDraft = text.split(CURRENT_DRAFT_START)[0];
  return beforeDraft.split(ISSUE_LIST_START)[0];
}
