import type { TestRow } from "@/features/tests/types/test-row";
import type { Comment } from "@/types/github/comment";

export function getTestedPrs(rows: readonly TestRow[]): number[] {
  const prs = rows.map((row) => row.pr).filter((pr) => pr !== null);
  return [...new Set(prs)].toSorted((left, right) => right - left);
}

export function getReportedPrs(commentsByPr: ReadonlyMap<number, readonly Comment[]>): number[] {
  return [...commentsByPr.keys()]
    .filter((pr) => (commentsByPr.get(pr)?.length ?? 0) > 0)
    .toSorted((left, right) => right - left);
}
