// 엔진이 코멘트 첫머리에 쓰는 글자와 같아야 한다
import type { Comment } from "@/types/github";

export enum CommentStart {
  PLAN = "📝",
  SPEC = "📋",
  PROMPT = "🧭",
  ACTIVITY = "📡",
  DISPATCH = "🤖 착수",
  QUESTION = "❓",
  WORK_REPORT = "🤖 Claude 실행 결과",
  TEST = "## 🧪 Claude 테스트", // Eval 도 「## 🧪 Eval」 코멘트를 남기므로 제목 전체로 가린다
  REVIEW = "## 🔍",
  CI_FAILED = "## 🛠",
  GATE = "## 🚦",
  LIMIT = "⏸",
  STOP = "⚠️",
  RESTART = "▶️",
}

// shared/github.py 의 BOT_LOGIN 과 같은 계정이다
const ENGINE_LOGIN: string = "github-actions[bot]";

export function isPersonComment(comment: Comment): boolean {
  return comment.user?.login !== ENGINE_LOGIN;
}

// 읽기만 하는 협업자도 COLLABORATOR 라서, 쓰기 권한 목록을 받지 못했을 때만 쓴다
const WRITER_ASSOCIATIONS: string[] = ["OWNER", "MEMBER", "COLLABORATOR"];

// 엔진은 저장소를 고칠 수 있는 사람의 코멘트만 답으로 읽는다
// ponytail: REST 는 글을 마지막으로 고친 사람을 알려 주지 않아 쓴 사람만 본다. 엔진은 고친 사람을 본다
export function isReply(comment: Comment): boolean {
  if (!isPersonComment(comment)) {
    return false;
  }
  return comment.isFromWriter ?? WRITER_ASSOCIATIONS.includes(comment.author_association);
}

export function hasPersonReply(comments: readonly Comment[]): boolean {
  return getRepliesAfterStart(comments).length > 0;
}

// 엔진도 이 코멘트들을 다음 일꾼에게 넘길 새 요청으로 읽는다
export function getRepliesAfterStart(comments: readonly Comment[]): Comment[] {
  const lastDispatchIndex: number = comments.findLastIndex(isStartOrQuestion);
  const commentsAfterDispatch: Comment[] = comments.slice(lastDispatchIndex + 1);
  return commentsAfterDispatch.filter(isReply);
}

export function isStartOrQuestion(comment: Comment): boolean {
  const hasMark: boolean = comment.body.startsWith(CommentStart.DISPATCH) || comment.body.startsWith(CommentStart.QUESTION);
  return hasMark && !isPersonComment(comment);
}

export function isPlanComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.PLAN);
}

export function isSpecComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.SPEC);
}

export function isPromptComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.PROMPT);
}

export function isActivityComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.ACTIVITY);
}

export function isTestComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.TEST);
}

export function isReviewComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.REVIEW);
}

export function isCiFailedComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.CI_FAILED);
}

export function isGateComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.GATE);
}

export function isStopComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.STOP) && !isPersonComment(comment);
}

export function isRestartOrVerdict(comment: Comment): boolean {
  const isRestart: boolean = comment.body.startsWith(CommentStart.DISPATCH) && !isPersonComment(comment);
  return isRestart || isTestComment(comment) || isReviewComment(comment);
}

// 판정은 첫 줄에 있다. 예: 「## 🧪 Claude 테스트 — ❌ 실패 (1/3)」
export function isFailedVerdict(comment: Comment): boolean {
  if (!isTestComment(comment) && !isReviewComment(comment)) {
    return false;
  }
  const title: string = comment.body.split("\n")[0];
  return title.includes("❌");
}
