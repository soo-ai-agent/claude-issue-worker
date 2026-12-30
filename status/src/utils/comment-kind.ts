// 이슈와 PR 에 달린 코멘트가 무슨 코멘트인지 가린다.
// 엔진은 코멘트마다 정해진 글자로 시작한다. 화면은 그 첫머리만 보고 무슨 코멘트인지 안다.
import type { Comment } from "@/types/github";

export enum CommentStart {
  PLAN = "📝", // 일꾼이 세운 할 일 계획
  PROMPT = "🧭", // 역할에게 준 지시문
  ACTIVITY = "📡", // 역할이 도는 동안의 활동 기록
  DISPATCH = "🤖 착수", // 이슈를 일꾼에게 맡겼다
  QUESTION = "❓", // 맡기기 전에 사람에게 물었다
  WORK_REPORT = "🤖 Claude 실행 결과", // 일꾼이 일을 마치고 쓴 보고
  TEST = "## 🧪 Claude 테스트", // 테스트 결과. Eval 도 「## 🧪 Eval」 코멘트를 남기므로 제목 전체로 가린다
  REVIEW = "## 🔍", // 리뷰 결과
  CI_FAILED = "## 🛠", // CI 가 실패해 일꾼에게 고치게 했다
  GATE = "## 🚦", // CI 를 통과해 병합해도 되는지 따졌다
  LIMIT = "⏸", // 사용량 한도에 걸려 쉰다
  STOP = "⚠️", // 더 하지 못하고 멈췄다
}

// 엔진이 쓰는 모든 코멘트의 첫머리. 위에 없는 것(📋 명세, ▶️ 다시 시작, Eval 결과)도 들어 있다
const ENGINE_COMMENT_STARTS = [
  "📝",
  "📋",
  "🧭",
  "📡",
  "🤖",
  "❓",
  "## 🧪",
  "## 🔍",
  "⚠️",
  "⏸",
  "▶️",
  "## 🛠",
  "## 🚦",
];

export function isPersonComment(comment: Comment): boolean {
  const isEngineComment = ENGINE_COMMENT_STARTS.some((start) => comment.body.startsWith(start));
  return !isEngineComment;
}

// 엔진은 저장소를 고칠 수 있는 사람의 코멘트만 답으로 읽는다.
// 그 밖의 사람이나 다른 봇이 단 글에는 다시 시작하지 않는다.
const WRITER_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];

export function isReply(comment: Comment): boolean {
  return isPersonComment(comment) && WRITER_ASSOCIATIONS.includes(comment.author_association);
}

// 마지막 착수나 질문 뒤에 답이 달렸는가
export function hasPersonReply(comments: Comment[]): boolean {
  const lastDispatchIndex = comments.findLastIndex(
    (comment) =>
      comment.body.startsWith(CommentStart.DISPATCH) ||
      comment.body.startsWith(CommentStart.QUESTION),
  );
  const commentsAfterDispatch = comments.slice(lastDispatchIndex + 1);
  return commentsAfterDispatch.some(isReply);
}

export function isPlanComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.PLAN);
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

export function isStopComment(comment: Comment): boolean {
  return comment.body.startsWith(CommentStart.STOP);
}

// 테스트나 리뷰가 실패로 끝났는가. 판정은 첫 줄에 있다. 예: 「## 🧪 Claude 테스트 — ❌ 실패 (1/3)」
export function isFailedVerdict(comment: Comment): boolean {
  if (!isTestComment(comment) && !isReviewComment(comment)) {
    return false;
  }
  const title = comment.body.split("\n")[0];
  return title.includes("❌");
}
