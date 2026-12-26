import { queryOptions } from "@tanstack/react-query";

import type { LoadedCapture } from "@/features/tests/types/loaded-capture";
import { readCapture } from "@/features/tests/utils/capture-file";
import { fetchCapture, testQueryKeys } from "@/lib/github/tests";

/**
 * 캡처 파일 하나 조회의 옵션입니다. 결과가 바뀌면(at) 다시 받아요. pr 이 null 이면 받지 않아요.
 * 저장소가 비공개일 수 있어 그림도 토큰으로 받고, 받은 김에 실제 크기를 재요.
 */
export function captureOptions(pr: number | null, at: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.capture(pr ?? 0, at, name),
    queryFn: async (): Promise<LoadedCapture> => readCapture(await fetchCapture(pr ?? 0, name), name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}
