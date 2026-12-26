import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import { type PersonGuideOfDetail, askText } from "@/features/dashboard/utils/person";
import { createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

// ponytail: 줄이 많아도 세 줄만 보이고 나머지는 이슈 화면으로 보낸다
const MAX_LINES: number = 3;

type PersonEntry = [number, PersonGuideOfDetail];

export interface NowBarView {
  // 보여 줄 줄(많아도 세 줄). 보드를 못 읽었거나 줄이 없으면 비어 있다
  readonly lines: readonly NowLine[];
  // 보여 주지 않은 나머지 줄 수
  readonly moreCount: number;
}

/** 엔진이 지금 무엇을 하는지 알리는 줄입니다. 보드를 못 읽으면(토큰 없음 등) 줄이 없어요. */
export function useNowBar(): NowBarView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return { lines: [], moreCount: 0 };
  }
  // 한 줄이라 부탁 문장만 쓴다
  const sentences: Map<number, string> = new Map([...persons].map(([number, person]: PersonEntry): [number, string] => [number, askText(person.guide.ask)]));
  const lines: NowLine[] = nowLines(createCards(boardQuery.data), boardQuery.data.runs, sentences);
  return { lines: lines.slice(0, MAX_LINES), moreCount: Math.max(0, lines.length - MAX_LINES) };
}
