import { expect, test } from "vitest";

import type { PersonLink } from "@/features/dashboard/types/person-link";
import type { Comment } from "@/types/github/comment";

import { PersonAction } from "./person";
import { makePersonLinks } from "./person-links";

const ACTIONS: readonly PersonAction[] = [PersonAction.REASON, PersonAction.RERUN, PersonAction.COMMENT];
const WHY: Comment = { id: 1, body: "멈췄어요", created_at: "", updated_at: "", html_url: "", issue_url: "", author_association: "OWNER" };

function labels(why: Comment | null | undefined): string[] {
  return makePersonLinks(ACTIONS, 7, why).map((link: PersonLink): string => link.label);
}

test("목록에서는 이유 보기를, 이슈 화면에서는 이유가 없을 때만 역할별 기록을 둔다", () => {
  expect(labels(undefined)).toEqual(["이유 보기", "코멘트 남기기"]);
  expect(labels(null)).toEqual(["역할별 기록 보기", "코멘트 남기기"]);
  expect(labels(WHY)).toEqual(["코멘트 남기기"]);
});

test("코멘트 링크만 코멘트 칸으로 간다는 표시를 넘긴다", () => {
  expect(makePersonLinks(ACTIONS, 7, undefined).map((link: PersonLink): boolean => link.state !== null)).toEqual([false, true]);
});
