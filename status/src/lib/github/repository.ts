import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import type { Repository } from "@/types/github/repository";

const repositoryQueryKeys = {
  repository: ["repository"] as const,
};

export function fetchRepository(): Promise<Repository> {
  return api.get<Repository>("");
}

export function repositoryOptions() {
  return queryOptions({ queryKey: repositoryQueryKeys.repository, queryFn: fetchRepository });
}
