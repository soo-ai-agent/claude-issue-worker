import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { captureOptions } from "@/features/tests/api/captures";
import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

export function useGetCaptures(pr: number | null, uploadedAt: string, names: readonly string[]): UseQueryResult<LoadedCapture, Error>[] {
  return useQueries({ queries: names.map((name: string) => captureOptions(pr, uploadedAt, name)) });
}
