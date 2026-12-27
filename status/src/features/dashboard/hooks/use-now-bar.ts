import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, makeNowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
const MAX_LINES = 3;

export interface NowBarView {
  readonly lines: readonly NowLine[];
  readonly moreCount: number;
}

function getSentenceByIssue(personGuides: ReadonlyMap<number, PersonGuideWithReason>): Map<number, string> {
  const sentences = new Map<number, string>();
  for (const [issueNumber, person] of personGuides) {
    sentences.set(issueNumber, person.guide.whatHappened);
  }
  return sentences;
}

export function useNowBar(): NowBarView {
  const boardQuery = useGetBoard();
  const personGuides = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return { lines: [], moreCount: 0 };
  }
  const lines = makeNowLines(makeIssueCards(boardQuery.data), boardQuery.data.runs, getSentenceByIssue(personGuides));
  return { lines: lines.slice(0, MAX_LINES), moreCount: Math.max(0, lines.length - MAX_LINES) };
}
