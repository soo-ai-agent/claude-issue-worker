import type { TestRow } from "@/features/tests/types/test-row";
import type { Comment } from "@/types/github/comment";

export function getTestedPrs(rows: readonly TestRow[]): number[] {
  const prs: number[] = rows.map((row: TestRow): number | null => row.pr).filter((pr: number | null): pr is number => pr !== null);
  return [...new Set(prs)].toSorted((left: number, right: number): number => right - left);
}

export function getReportedPrs(commentsByPr: ReadonlyMap<number, readonly Comment[]>): number[] {
  return [...commentsByPr.keys()]
    .filter((pr: number): boolean => (commentsByPr.get(pr)?.length ?? 0) > 0)
    .toSorted((left: number, right: number): number => right - left);
}
