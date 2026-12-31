import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";

import { IssueCard } from "@/features/dashboard/components/issue-card";
import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { type PersonGuideWithReason, findGuideWithReason } from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";

const HALTED: StageState = {
  progress: Progress.NEEDS_PERSON,
  stage: Stage.PERSON,
  cause: PersonCause.HALTED,
};
const NOT_STARTED: StageState = { ...HALTED, cause: PersonCause.NOT_STARTED };

function comment(body: string, createdAt: string): Comment {
  return { body, created_at: createdAt, author_association: "OWNER" } as Comment;
}

function findTodo(state: StageState, comments: Comment[]): PersonGuideWithReason {
  const todo: PersonGuideWithReason | null = findGuideWithReason(state, { comments, pullRequestComments: [] });
  if (todo === null) {
    throw new Error("사람이 할 일이 없는 상태예요");
  }
  return todo;
}

function renderTodo(todo: PersonGuideWithReason, isOnOverview: boolean): string {
  return renderToString(
    <MemoryRouter>
      <PersonTodo guide={todo.guide} issueNumber={7} head={null} reason={todo.reason} reasonComment={todo.reasonComment} isOnOverview={isOnOverview} openPullRequestNumber={null} />
    </MemoryRouter>,
  );
}

// 예: 「<div class="head"></div>」
const EMPTY_DIV: RegExp = /<div[^>]*><\/div>/;

test("머리로 null 을 받으면 빈 머리 줄을 그리지 않는다", (): void => {
  expect(renderTodo(findTodo(HALTED, []), false)).not.toMatch(EMPTY_DIV);
});

test("개요 탭으로 가는 「전체 보기」는 목록에서만 그리고, 이슈의 개요 탭에서는 그리지 않는다", (): void => {
  const undone: string = ["- 첫째", "- 둘째", "- 셋째", "- 넷째"].join("\n");
  const report: Comment = comment(`🤖 Claude 실행 결과 (노드: code):\n\n## 못 한 것\n${undone}`, "2026-01-01");
  const todo: PersonGuideWithReason = findTodo(NOT_STARTED, [report]);
  expect(todo.reason?.tab).toBe("overview");

  const onList: string = renderTodo(todo, false);
  expect(onList).toContain('href="/issues/7/overview"');
  expect(onList).toContain("전체 보기");

  const onOverview: string = renderTodo(todo, true);
  expect(onOverview).toContain("그 밖에");
  expect(onOverview).not.toContain("전체 보기");
  expect(onOverview).not.toContain("·");
});

test("다른 탭으로 가는 「전체 보기」는 이슈의 개요 탭에서도 그린다", (): void => {
  const stop: Comment = comment("⚠️ 다음 단계를 시작하지 못해 멈췄어요.\n\n- **왜**: 실행을 띄우지 못했어요.", "2026-01-01");
  const todo: PersonGuideWithReason = findTodo(HALTED, [stop]);
  expect(renderTodo(todo, true)).toContain('href="/issues/7/activity"');
});

test("답을 남겨 기다리는 이슈의 카드에는 「사람 확인」을 적지 않는다", (): void => {
  const stop: Comment = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const reply: Comment = comment("2번 할 일은 빼 주세요", "2026-01-01T03:00:00Z");
  const issue: Issue = { number: 7, title: "장바구니" } as Issue;
  const card = { issue, pullRequest: null, state: HALTED };

  function renderCard(comments: Comment[]): string {
    return renderToString(
      <MemoryRouter>
        <IssueCard card={card} guide={findTodo(HALTED, comments).guide} />
      </MemoryRouter>,
    );
  }

  const replied: string = renderCard([stop, reply]);
  expect(replied).toContain('data-progress="waiting"');
  expect(replied).not.toContain("사람 확인");
  expect(renderCard([stop])).toContain("사람 확인");
});
