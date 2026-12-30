import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

import { PersonTodo } from "@/features/dashboard/components/person-todo";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";
import { type PersonGuideWithReason, findGuideWithReason } from "@/features/dashboard/utils/person";
import type { Comment, Issue } from "@/types/github";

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
  const todo = findGuideWithReason(state, { comments, pullRequestComments: [] });
  if (todo === null) {
    throw new Error("사람이 할 일이 없는 상태예요");
  }
  return todo;
}

// 이슈 화면은 reasonComment 를 주고(없으면 null), 목록 화면은 주지 않는다
function renderTodo(todo: PersonGuideWithReason, reasonComment?: Comment | null): string {
  return renderToString(
    <MemoryRouter>
      <PersonTodo
        guide={todo.guide}
        issueNumber={7}
        head={null}
        reason={todo.reason}
        reasonComment={reasonComment}
        openPullRequestNumber={null}
      />
    </MemoryRouter>,
  );
}

// 안이 빈 div. 예: 「<div class="head"></div>」
const EMPTY_DIV = /<div[^>]*><\/div>/;

test("머리로 null 을 받으면 빈 머리 줄을 그리지 않는다", () => {
  expect(renderTodo(findTodo(HALTED, []))).not.toMatch(EMPTY_DIV);
});

test("개요 탭으로 가는 「전체 보기」는 목록에서만 그리고, 이슈의 개요 탭에서는 그리지 않는다", () => {
  const undone = ["- 첫째", "- 둘째", "- 셋째", "- 넷째"].join("\n");
  const report = comment(
    `🤖 Claude 실행 결과 (노드: code):\n\n## 못 한 것\n${undone}`,
    "2026-01-01",
  );
  const todo = findTodo(NOT_STARTED, [report]);
  expect(todo.reason?.tab).toBe("overview");

  const onList = renderTodo(todo);
  expect(onList).toContain('href="/issues/7/overview"');
  expect(onList).toContain("전체 보기");

  // 남은 수는 그대로 적고, 수와 링크 사이의 가운뎃점은 링크와 함께 뺀다
  const onOverview = renderTodo(todo, todo.reasonComment);
  expect(onOverview).toContain("그 밖에");
  expect(onOverview).not.toContain("전체 보기");
  expect(onOverview).not.toContain("·");
});

test("다른 탭으로 가는 「전체 보기」는 이슈의 개요 탭에서도 그린다", () => {
  const stop = comment(
    "⚠️ 다음 단계를 시작하지 못해 멈췄어요.\n\n- **왜**: 실행을 띄우지 못했어요.",
    "2026-01-01",
  );
  const todo = findTodo(HALTED, [stop]);
  expect(renderTodo(todo, todo.reasonComment)).toContain('href="/issues/7/activity"');
});

test("답을 남겨 기다리는 이슈는 목록에서 「사람 확인」이 아니라 「기다림」으로 적는다", () => {
  const stop = comment("⚠️ 테스트가 3번 통과하지 못해 멈췄어요.", "2026-01-01T02:00:00Z");
  const reply = comment("2번 할 일은 빼 주세요", "2026-01-01T03:00:00Z");
  const issue = { number: 7, title: "장바구니" } as Issue;
  const card = { issue, pullRequest: null, state: HALTED };

  function renderItem(comments: Comment[]): string {
    const item = { card, person: findTodo(HALTED, comments) };
    return renderToString(
      <MemoryRouter>
        <PersonTodoListItem item={item} />
      </MemoryRouter>,
    );
  }

  const replied = renderItem([stop, reply]);
  expect(replied).toContain("기다림");
  expect(replied).not.toContain("사람 확인");
  expect(renderItem([stop])).toContain("사람 확인");
});
