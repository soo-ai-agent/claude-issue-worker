import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import type { Impact } from "@/features/impact/types/impact";
import { impactOfText } from "@/features/impact/utils/impact";
import { fetchTestFile, testQueryKeys } from "@/lib/github/tests";

/**
 * PR 의 「영향 범위」(impact.json) 조회의 옵션입니다. 테스터가 올리지 않았거나 형식이 다르면 null 이에요.
 * 닫히거나 병합된 PR 은 테스터가 다시 돌지 않으니 한 번만 읽어요.
 */
export function impactOptions(pr: number, isOpen: boolean) {
  return queryOptions({
    // 테스트 결과 파일의 키는 테스트 요청 파일(lib/github/tests)이 정한다. 테스트 화면이 같은 키로 다시 받게 한다
    queryKey: testQueryKeys.impact(pr),
    queryFn: async (): Promise<Impact | null> => {
      const text: string | null = await fetchTestFile(pr, "impact.json");
      return text === null ? null : impactOfText(text);
    },
    refetchInterval: isOpen ? RELOAD_INTERVAL_MS : false,
  });
}
