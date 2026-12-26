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

// 저장소 이름은 고르면 주소에 들어가므로 모양이 맞는 것만 남긴다
function candidatesOf(rows: readonly RepositoryRow[]): RepoCandidate[] {
  return rows.filter((row: RepositoryRow): boolean => isRepositoryName(row.full_name)).map((row: RepositoryRow): RepoCandidate => {
    return {
      fullName: row.full_name,
      description: row.description ?? "",
      isPrivate: row.private,
      updatedAt: row.pushed_at ?? row.updated_at ?? "",
    };
  });
}

function ownerPart(owner: string): string {
  if (!/^[A-Za-z0-9_.-]+$/.test(owner)) {
    throw new InputError(`저장소 주인 이름이 잘못됐어요: ${owner}`);
  }
  return encodeURIComponent(owner);
}

/**
 * 스킬 저장소로 고를 후보입니다: 토큰으로 볼 수 있는 저장소와 owner 의 저장소. 최근 고친 순으로 100개씩 읽습니다.
 * 한쪽만 읽혀도 그것으로 답하고, 둘 다 못 읽으면 첫 오류를 던집니다.
 */
async function fetchRepoCandidates(owner: string): Promise<readonly RepoCandidate[]> {
  const results: PromiseSettledResult<RepositoryRow[]>[] = await Promise.allSettled([
    api.get<RepositoryRow[]>(`${GITHUB_API}/user/repos?sort=pushed&per_page=100`),
    api.get<RepositoryRow[]>(`${GITHUB_API}/users/${ownerPart(owner)}/repos?sort=pushed&per_page=100`),
  ]);
  const rows: RepositoryRow[] = results.flatMap((result: PromiseSettledResult<RepositoryRow[]>): RepositoryRow[] => {
    return result.status === "fulfilled" ? result.value : [];
  });
  const failed: PromiseSettledResult<RepositoryRow[]> = results[0];
  if (rows.length === 0 && failed.status === "rejected") {
    throw failed.reason;
  }
  return candidatesOf(rows);
}

/** owner 의 저장소를 이름으로 찾습니다. term 은 searchTermOf 로 거른 낱말입니다. */
async function searchRepoCandidates(owner: string, term: string): Promise<readonly RepoCandidate[]> {
  const query: string = encodeURIComponent(`${term} in:name user:${owner} fork:true`);
  const found: { items: RepositoryRow[] } = await api.get(`${GITHUB_API}/search/repositories?q=${query}&per_page=20`);
  return candidatesOf(found.items);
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

/** 스킬 저장소로 고를 후보 조회의 옵션입니다. */
export function repoCandidatesOptions(owner: string) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.candidates(owner),
    queryFn: (): Promise<readonly RepoCandidate[]> => fetchRepoCandidates(owner),
    staleTime: STALE_MS.repoCandidates,
  });
}

/** owner 의 저장소를 이름으로 찾는 조회의 옵션입니다. isEnabled 가 false 면 찾지 않습니다. */
export function repoSearchOptions(owner: string, term: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.search(owner, term),
    queryFn: (): Promise<readonly RepoCandidate[]> => searchRepoCandidates(owner, term),
    enabled: isEnabled,
    staleTime: STALE_MS.repoCandidates,
  });
}

/** 고른 스킬 저장소의 브랜치와 태그 조회의 옵션입니다. repo 가 빈 글자면 읽지 않습니다. */
export function skillsVersionsOptions(repo: string) {
  return queryOptions({
    queryKey: skillSourceQueryKeys.versions(repo),
    queryFn: (): Promise<SkillsVersions> => fetchSkillsVersions(repo),
    enabled: repo !== "",
    staleTime: STALE_MS.skillVersions,
  });
}
