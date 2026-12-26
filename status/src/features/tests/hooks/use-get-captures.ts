import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { captureOptions } from "@/features/tests/api/captures";
import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

/** PR 의 마지막 결과에 딸린 캡처 파일들을 이름 순서대로 받습니다. */
export function useGetCaptures(pr: number | null, at: string, names: readonly string[]): UseQueryResult<LoadedCapture, Error>[] {
  return useQueries({ queries: names.map((name: string) => captureOptions(pr, at, name)) });
}
