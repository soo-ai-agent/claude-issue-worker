import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import type { Repository } from "@/types/github";

const repositoryQueryKeys = {
  repository: ["repository"] as const,
};

interface RepositoryResponse extends Omit<Repository, "canPush"> {
  permissions?: { push: boolean };
}

export async function getRepository(repositoryApiUrl: string = ""): Promise<Repository> {
  const { permissions, ...repository }: RepositoryResponse = await api.get<RepositoryResponse>(repositoryApiUrl);
  return { ...repository, canPush: permissions?.push === true };
}

export function repositoryOptions() {
  return queryOptions({ queryKey: repositoryQueryKeys.repository, queryFn: (): Promise<Repository> => getRepository() });
}
