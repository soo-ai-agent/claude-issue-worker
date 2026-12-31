import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { expect, test } from "vitest";

import { findPersonGuide } from "./person";
import { PersonAction } from "./person-guide-text";
import { type PersonLink, findFirstPersonLink, makeIssuePersonLinks, makePersonLinks } from "./person-links";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { Comment } from "@/types/github/comment";

const ACTIONS: PersonAction[] = [PersonAction.REASON, PersonAction.RERUN, PersonAction.COMMENT];
const WHY: Comment = {
  id: 1,
  body: "멈췄어요",
  created_at: "",
  updated_at: "",
  html_url: "",
  issue_url: "",
  author_association: "OWNER",
};

function labels(links: readonly PersonLink[]): string[] {
  return links.map((link: PersonLink): string => link.label);
}

test("목록에서는 이유 보기를, 이슈 화면에서는 이유가 없을 때만 역할별 기록을 둔다", (): void => {
  expect(labels(makePersonLinks(ACTIONS, 7))).toEqual(["이유 보기", "코멘트 남기기"]);
  expect(labels(makeIssuePersonLinks(ACTIONS, 7, null))).toEqual(["역할별 기록 보기", "코멘트 남기기"]);
  expect(labels(makeIssuePersonLinks(ACTIONS, 7, WHY))).toEqual(["코멘트 남기기"]);
});

test("코멘트 링크만 코멘트 칸으로 간다는 표시를 넘긴다", (): void => {
  expect(makePersonLinks(ACTIONS, 7).map((link: PersonLink): boolean => link.state !== null)).toEqual([false, true]);
});

function firstLink(cause: PersonCause): PersonLink | null {
  const guide: PersonGuide | null = findPersonGuide({ progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause });
  if (guide === null) {
    throw new Error("사람에게 보여 줄 안내가 없는 상태예요");
  }
  return findFirstPersonLink(guide, 7);
}

test("목록의 버튼은 첫 행동 하나이고, 그 자리에서 누르는 행동이면 이슈 개요로 보낸다", (): void => {
  expect(firstLink(PersonCause.TEST_ROUNDS)).toEqual({
    label: "테스트 결과 보기",
    path: "/issues/7/test",
    state: null,
  });
  expect(firstLink(PersonCause.QUESTION)).toEqual({
    label: "코멘트 남기기",
    path: "/issues/7/overview",
    state: { toComment: true },
  });
  expect(firstLink(PersonCause.NEXT_FAILED)).toEqual({
    label: "할 일 보기",
    path: "/issues/7/overview",
    state: null,
  });
  expect(firstLink(PersonCause.REPLIED)).toBeNull();
});
