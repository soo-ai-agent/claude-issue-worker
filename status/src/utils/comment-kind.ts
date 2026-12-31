// 엔진이 코멘트 첫머리에 쓰는 글자와 같아야 한다
import type { Comment } from "@/types/github/comment";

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

const ENGINE_COMMENT_STARTS: string[] = [...Object.values(CommentStart), "🤖", "## 🧪"];

// 사람의 답도 ✅ 로 시작할 수 있어 뒤의 말까지 견준다.
// 예: 「✅ 연결된 PR 이 머지되어 …」, 「✅ PR #7 을 `develop` 브랜치에 …」, 「🧹 연결된 이슈 #5 가 …」
const ENGINE_CLOSE_COMMENT: RegExp = /^(?:✅ 연결된 PR 이 머지되어|✅ PR #\d+ 을 `|🧹 연결된 이슈 #\d+ 가)/u;

export function isPersonComment(comment: Comment): boolean {
  const hasEngineStart: boolean = ENGINE_COMMENT_STARTS.some((start: string): boolean => comment.body.startsWith(start));
  return !hasEngineStart && !ENGINE_CLOSE_COMMENT.test(comment.body);
}

// 엔진은 저장소를 고칠 수 있는 사람의 코멘트만 답으로 읽는다
const WRITER_ASSOCIATIONS: string[] = ["OWNER", "MEMBER", "COLLABORATOR"];

export function isReply(comment: Comment): boolean {
  return isPersonComment(comment) && WRITER_ASSOCIATIONS.includes(comment.author_association);
}

export function hasPersonReply(comments: readonly Comment[]): boolean {
  return getRepliesAfterStart(comments).length > 0;
}

// 엔진도 이 코멘트들을 다음 일꾼에게 넘길 새 요청으로 읽는다
export function getRepliesAfterStart(comments: readonly Comment[]): Comment[] {
  const lastDispatchIndex: number = comments.findLastIndex((comment: Comment): boolean => comment.body.startsWith(CommentStart.DISPATCH) || comment.body.startsWith(CommentStart.QUESTION));
  const commentsAfterDispatch: Comment[] = comments.slice(lastDispatchIndex + 1);
  return commentsAfterDispatch.filter(isReply);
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
  return comment.body.startsWith(CommentStart.STOP);
}

export function isRestartOrVerdict(comment: Comment): boolean {
  const isRestart: boolean = comment.body.startsWith(CommentStart.DISPATCH);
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
