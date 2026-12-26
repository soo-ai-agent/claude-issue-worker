import type { TestRow } from "@/features/tests/types/test-row";
import type { Comment } from "@/types/github/comment";

/** 테스트한 PR 번호입니다. 겹치지 않게, 최근 PR 이 먼저예요. */
export function testedPrsOf(rows: readonly TestRow[]): number[] {
  const prs: number[] = rows.map((row: TestRow): number | null => row.pr).filter((pr: number | null): pr is number => pr !== null);
  return [...new Set(prs)].toSorted((a: number, b: number): number => b - a);
}

/** 테스터가 결과 보고를 남긴 PR 번호입니다. 최근 PR 이 먼저예요. */
export function reportedPrsOf(commentsByPr: ReadonlyMap<number, readonly Comment[]>): number[] {
  return [...commentsByPr.keys()]
    .filter((pr: number): boolean => (commentsByPr.get(pr)?.length ?? 0) > 0)
    .toSorted((a: number, b: number): number => b - a);
}
