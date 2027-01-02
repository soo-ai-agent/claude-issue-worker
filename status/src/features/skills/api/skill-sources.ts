import { queryOptions } from "@tanstack/react-query";

import { STALE_MS } from "@/config/refresh-interval";
import { api, GITHUB_API } from "@/lib/api-client";
import { InputError } from "@/lib/api-error";
import { makeRepositoryUrl } from "@/features/skills/api/shared-skills";
import { isRepositoryName } from "@/features/skills/utils/shared-skills";
import { CANDIDATE_PAGE_SIZE } from "@/features/skills/utils/skill-source";
import type { RepoCandidate, VersionTag } from "@/features/skills/types";

// 예: soo-ai-agent
const OWNER_PATTERN: RegExp = /^[A-Za-z0-9_.-]+$/;

interface RepositoryRow {
  full_name: string;
  description: string | null;
  private: boolean;
  pushed_at: string | null;
  updated_at: string;
}

interface RepositorySearch {
  items: RepositoryRow[];
}

interface BranchRow {
  name: string;
}

interface TagRow {
  name: string;
  commit: { sha: string };
}

// ponytail: 브랜치와 태그를 100개씩만 읽으므로 그 뒤의 것은 이름을 직접 적어야 한다
export interface SkillsVersions {
  branches: string[];
  tags: VersionTag[];
}

export const NO_VERSIONS: SkillsVersions = { branches: [], tags: [] };

export function repoCandidatesOptions(owner: string) {
  return queryOptions({
    queryKey: ["skill-sources", "candidates", owner],
    queryFn: (): Promise<RepoCandidate[]> => getRepoCandidates(owner),
    staleTime: STALE_MS.repoCandidates,
  });
}

export function repoSearchOptions(owner: string, term: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["skill-sources", "search", owner, term],
    queryFn: (): Promise<RepoCandidate[]> => searchRepoCandidates(owner, term),
    enabled: isEnabled,
    staleTime: STALE_MS.repoCandidates,
  });
}

export function skillsVersionsOptions(repo: string) {
  return queryOptions({
    queryKey: ["skill-sources", "versions", repo],
    queryFn: (): Promise<SkillsVersions> => getSkillsVersions(repo),
    staleTime: STALE_MS.skillVersions,
  });
}

async function getRepoCandidates(owner: string): Promise<RepoCandidate[]> {
  const listQuery: string = `sort=pushed&per_page=${CANDIDATE_PAGE_SIZE}`;
  const [mine, owners]: [PromiseSettledResult<RepositoryRow[]>, PromiseSettledResult<RepositoryRow[]>] = await Promise.allSettled([
    api.get<RepositoryRow[]>(`${GITHUB_API}/user/repos?${listQuery}`),
    api.get<RepositoryRow[]>(`${GITHUB_API}/users/${encodeOwner(owner)}/repos?${listQuery}`),
  ]);
  const myRows: RepositoryRow[] = mine.status === "fulfilled" ? mine.value : [];
  const ownerRows: RepositoryRow[] = owners.status === "fulfilled" ? owners.value : [];
  const rows: RepositoryRow[] = [...myRows, ...ownerRows];
  if (rows.length === 0 && mine.status === "rejected") {
    throw mine.reason;
  }
  return makeCandidates(rows);
}

function encodeOwner(owner: string): string {
  if (!OWNER_PATTERN.test(owner)) {
    throw new InputError(`저장소 주인 이름이 잘못됐어요: ${owner}`);
  }
  return encodeURIComponent(owner);
}

async function searchRepoCandidates(owner: string, term: string): Promise<RepoCandidate[]> {
  const query: string = encodeURIComponent(`${term} in:name user:${owner} fork:true`);
  const found: RepositorySearch = await api.get<RepositorySearch>(`${GITHUB_API}/search/repositories?q=${query}&per_page=20`);
  return makeCandidates(found.items);
}

function makeCandidates(rows: readonly RepositoryRow[]): RepoCandidate[] {
  const usableRows: RepositoryRow[] = rows.filter((row: RepositoryRow): boolean => isRepositoryName(row.full_name));
  return usableRows.map(
    (row: RepositoryRow): RepoCandidate => ({
      fullName: row.full_name,
      description: row.description ?? "",
      isPrivate: row.private,
      updatedAt: row.pushed_at ?? row.updated_at,
    }),
  );
}

async function getSkillsVersions(repo: string): Promise<SkillsVersions> {
  const url: string = makeRepositoryUrl(repo);
  const [branches, tags]: [BranchRow[], TagRow[]] = await Promise.all([api.get<BranchRow[]>(`${url}/branches?per_page=100`), api.get<TagRow[]>(`${url}/tags?per_page=100`)]);
  return {
    branches: branches.map((branch: BranchRow): string => branch.name),
    tags: tags.map((tag: TagRow): VersionTag => ({ name: tag.name, sha: tag.commit.sha })),
  };
}
