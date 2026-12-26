import { queryOptions } from "@tanstack/react-query";

import type { LoadedCapture } from "@/features/tests/types/loaded-capture";
import { readCapture } from "@/features/tests/utils/capture-file";
import { fetchCapture, testQueryKeys } from "@/lib/github/tests";

// 비공개 저장소의 그림은 주소만으로 열리지 않아 토큰으로 받는다
export function captureOptions(pr: number | null, uploadedAt: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.capture(pr ?? 0, uploadedAt, name),
    queryFn: async (): Promise<LoadedCapture> => readCapture(await fetchCapture(pr ?? 0, name), name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}
