import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, makeNowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

const MAX_LINES: number = 3;

export interface NowBarView {
  readonly lines: readonly NowLine[];
  readonly moreCount: number;
}

function getSentenceByIssue(personGuides: ReadonlyMap<number, PersonGuideWithReason>): Map<number, string> {
  const sentences: Map<number, string> = new Map();
  for (const [issueNumber, person] of personGuides) {
    sentences.set(issueNumber, person.guide.whatHappened);
  }
  return sentences;
}

export function useNowBar(): NowBarView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: ReadonlyMap<number, PersonGuideWithReason> = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return { lines: [], moreCount: 0 };
  }
  const lines: NowLine[] = makeNowLines(makeIssueCards(boardQuery.data), boardQuery.data.runs, getSentenceByIssue(personGuides));
  return { lines: lines.slice(0, MAX_LINES), moreCount: Math.max(0, lines.length - MAX_LINES) };
}
