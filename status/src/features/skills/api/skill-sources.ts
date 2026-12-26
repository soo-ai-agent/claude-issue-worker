import { queryOptions } from "@tanstack/react-query";

import { STALE_MS } from "@/config/refresh-interval";
import { api, GITHUB_API } from "@/lib/api-client";
import { InputError } from "@/lib/api-error";
import { isRepositoryName } from "@/features/skills/utils/shared-skills";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import type { SkillsVersions } from "@/features/skills/types/skills-versions";

const skillSourceQueryKeys = {
  candidates: (owner: string) => ["skill-sources", "candidates", owner] as const,
  search: (owner: string, term: string) => ["skill-sources", "search", owner, term] as const,
  versions: (repo: string) => ["skill-sources", "versions", repo] as const,
};

interface RepositoryRow {
  readonly full_name: string;
  readonly description: string | null;
  readonly private: boolean;
  readonly pushed_at?: string | null;
  readonly updated_at?: string | null;
}

function makeCandidates(rows: readonly RepositoryRow[]): RepoCandidate[] {
  return rows.filter((row: RepositoryRow): boolean => isRepositoryName(row.full_name)).map((row: RepositoryRow): RepoCandidate => {
    return {
      fullName: row.full_name,
      description: row.description ?? "",
      isPrivate: row.private,
      updatedAt: row.pushed_at ?? row.updated_at ?? "",
    };
  });
}

function encodeOwner(owner: string): string {
  if (!/^[A-Za-z0-9_.-]+$/.test(owner)) {
    throw new InputError(`저장소 주인 이름이 잘못됐어요: ${owner}`);
  }
  return encodeURIComponent(owner);
}

async function fetchRepoCandidates(owner: string): Promise<readonly RepoCandidate[]> {
  const results: PromiseSettledResult<RepositoryRow[]>[] = await Promise.allSettled([
    api.get<RepositoryRow[]>(`${GITHUB_API}/user/repos?sort=pushed&per_page=100`),
    api.get<RepositoryRow[]>(`${GITHUB_API}/users/${encodeOwner(owner)}/repos?sort=pushed&per_page=100`),
  ]);
  const rows: RepositoryRow[] = results.flatMap((result: PromiseSettledResult<RepositoryRow[]>): RepositoryRow[] => {
    return result.status === "fulfilled" ? result.value : [];
  });
  const failed: PromiseSettledResult<RepositoryRow[]> = results[0];
  if (rows.length === 0 && failed.status === "rejected") {
    throw failed.reason;
  }
  return makeCandidates(rows);
}

async function searchRepoCandidates(owner: string, term: string): Promise<readonly RepoCandidate[]> {
  const query: string = encodeURIComponent(`${term} in:name user:${owner} fork:true`);
  const found: { items: RepositoryRow[] } = await api.get(`${GITHUB_API}/search/repositories?q=${query}&per_page=20`);
  return makeCandidates(found.items);
}

async function fetchSkillsVersions(repo: string): Promise<SkillsVersions> {
  if (!isRepositoryName(repo)) {
    throw new InputError(`스킬 저장소 이름이 잘못됐어요: ${repo}. 소유자/저장소 모양으로 적어 주세요.`);
  }
  const url: string = `${GITHUB_API}/repos/${repo}`;
  const [branches, tags]: { name: string }[][] = await Promise.all([
    api.get<{ name: string }[]>(`${url}/branches?per_page=100`),
    api.get<{ name: string }[]>(`${url}/tags?per_page=100`),
  ]);
  return { branches: branches.map((row: { name: string }): string => row.name), tags: tags.map((row: { name: string }): string => row.name) };
}

export function repoCandidatesOptions(owner: string) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.candidates(owner),
    queryFn: (): Promise<readonly RepoCandidate[]> => fetchRepoCandidates(owner),
    staleTime: STALE_MS.repoCandidates,
  });
}

export function repoSearchOptions(owner: string, term: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.search(owner, term),
    queryFn: (): Promise<readonly RepoCandidate[]> => searchRepoCandidates(owner, term),
    enabled: isEnabled,
    staleTime: STALE_MS.repoCandidates,
  });
}

export function skillsVersionsOptions(repo: string) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.versions(repo),
    queryFn: (): Promise<SkillsVersions> => fetchSkillsVersions(repo),
    enabled: repo !== "",
    staleTime: STALE_MS.skillVersions,
  });
}
