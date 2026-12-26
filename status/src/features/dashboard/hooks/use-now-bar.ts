import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

const MAX_LINES: number = 3;

type PersonEntry = [number, PersonGuideOfDetail];

export interface NowBarView {
  readonly lines: readonly NowLine[];
  readonly moreCount: number;
}

export function useNowBar(): NowBarView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return { lines: [], moreCount: 0 };
  }
  const sentences: Map<number, string> = new Map([...persons].map(([number, person]: PersonEntry): [number, string] => [number, person.guide.what]));
  const lines: NowLine[] = nowLines(createCards(boardQuery.data), boardQuery.data.runs, sentences);
  return { lines: lines.slice(0, MAX_LINES), moreCount: Math.max(0, lines.length - MAX_LINES) };
}
