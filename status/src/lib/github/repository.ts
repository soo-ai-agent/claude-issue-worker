import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import type { Repository } from "@/types/github/repository";

const repositoryQueryKeys = {
  repository: ["repository"] as const,
};

export function fetchRepository(): Promise<Repository> {
  return api.get<Repository>("");
}

/** 작업 저장소 조회의 옵션입니다. 여러 feature 의 조회 hook 이 이 옵션 하나를 써서 캐시를 함께 써요. */
export function repositoryOptions() {
  return queryOptions({ queryKey: repositoryQueryKeys.repository, queryFn: fetchRepository });
}
