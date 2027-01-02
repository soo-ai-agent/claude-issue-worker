import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { expect, test } from "vitest";

import { findPersonGuide, WhyKind } from "./person";
import { PersonAction } from "./person-guide-text";
import { type PersonLink, findFirstPersonLink, makeIssuePersonLinks, makePersonLinks } from "./person-links";
import { PersonCause, Progress, Stage } from "@/features/dashboard/types";
import type { Comment } from "@/types/github";

const ACTIONS: PersonAction[] = [PersonAction.REASON, PersonAction.RERUN, PersonAction.COMMENT];
const STOP: Comment = {
  id: 1,
  body: "멈췄어요",
  created_at: "",
  updated_at: "",
  html_url: "",
  issue_url: "",
  isFromWriter: false,
  user: { login: "github-actions[bot]" },
};

function labels(links: readonly PersonLink[]): string[] {
  return links.map((link: PersonLink): string => link.label);
}

test("목록에서는 이유 보기를, 이슈 화면에서는 이유가 없을 때만 역할별 기록을 둔다", (): void => {
  expect(labels(makePersonLinks(ACTIONS, 7))).toEqual(["이유 보기", "코멘트 남기기"]);
  expect(labels(makeIssuePersonLinks(ACTIONS, 7, { kind: WhyKind.NONE }))).toEqual(["역할별 기록 보기", "코멘트 남기기"]);
  expect(labels(makeIssuePersonLinks(ACTIONS, 7, { kind: WhyKind.COMMENT, comment: STOP }))).toEqual(["코멘트 남기기"]);
});

test("코멘트 링크만 코멘트 칸으로 간다는 표시를 넘긴다", (): void => {
  expect(makePersonLinks(ACTIONS, 7).map((link: PersonLink): boolean => link.isCommentLink)).toEqual([false, true]);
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
    isCommentLink: false,
  });
  expect(firstLink(PersonCause.QUESTION)).toEqual({
    label: "코멘트 남기기",
    path: "/issues/7/overview",
    isCommentLink: true,
  });
  expect(firstLink(PersonCause.NEXT_FAILED)).toEqual({
    label: "할 일 보기",
    path: "/issues/7/overview",
    isCommentLink: false,
  });
  expect(firstLink(PersonCause.REPLIED)).toBeNull();
});
