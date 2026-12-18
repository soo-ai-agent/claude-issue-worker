import { api } from "@/api/common/client";
import type { Repository } from "@/types/github";

export const repositoryQueryKeys = {
  repository: ["repository"] as const,
};

export function fetchRepository(): Promise<Repository> {
  return api.get<Repository>("");
}
