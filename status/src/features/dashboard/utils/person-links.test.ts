import { expect, test } from "vitest";

import type { PersonAnswer } from "@/features/dashboard/types/person-answer";
import type { PersonLink } from "@/features/dashboard/types/person-link";

import { PersonAction } from "./person-action";
import { personLinksOf } from "./person-links";

const ANSWERS: readonly PersonAnswer[] = [
  { when: "문제가 있어요", does: "고칠 점 적기", action: PersonAction.COMMENT, note: "따로 정한 설명" },
  { when: "괜찮아요", does: "병합하러 가기", action: PersonAction.MERGE },
  { when: "모르겠어요", does: "다시 시켜 보기", action: PersonAction.RERUN },
];

test("버튼은 언제 고르고 누르면 무엇을 하는지를 적고, 바로 실행하지 않으면 그렇다고 알린다", () => {
  const links: PersonLink[] = personLinksOf(ANSWERS, 7, true);
  expect(links.map((link: PersonLink): string => link.label)).toEqual(["문제가 있어요 — 고칠 점 적기", "괜찮아요 — 병합하러 가기", "모르겠어요 — 다시 시켜 보기"]);
  expect(links[0].note).toBe("따로 정한 설명");
  expect(links[1].note).toContain("거기서 병합 버튼을 눌러야 병합돼요");
});

test("열린 PR 이 없으면 다시 돌리는 답을 뺀다", () => {
  expect(personLinksOf(ANSWERS, 7, false).some((link: PersonLink): boolean => link.isRerun)).toBe(false);
});

test("코멘트 링크만 코멘트 칸으로 간다는 표시를 넘긴다", () => {
  expect(personLinksOf(ANSWERS, 7, true).map((link: PersonLink): boolean => link.state !== null)).toEqual([true, false, false]);
});
