import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, makeNowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

const MAX_LINES: number = 3;

type PersonEntry = [number, PersonGuideWithReason];

export interface NowBarView {
  readonly lines: readonly NowLine[];
  readonly moreCount: number;
}

export function useNowBar(): NowBarView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: ReadonlyMap<number, PersonGuideWithReason> = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return { lines: [], moreCount: 0 };
  }
  const sentences: Map<number, string> = new Map([...personGuides].map(([number, person]: PersonEntry): [number, string] => [number, person.guide.whatHappened]));
  const lines: NowLine[] = makeNowLines(makeIssueCards(boardQuery.data), boardQuery.data.runs, sentences);
  return { lines: lines.slice(0, MAX_LINES), moreCount: Math.max(0, lines.length - MAX_LINES) };
}
