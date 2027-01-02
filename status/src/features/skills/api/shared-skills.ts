import { queryOptions } from "@tanstack/react-query";

import { getOrNull, InputError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { readPullRequest, type PullRequestResponse } from "@/lib/github/branch";
import { encodePath, getTextFile, type TextFile } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import { getSkillDescription } from "@/lib/github/setup";
import { findSkillEntries, isRepositoryName, SKILL_BRANCH_PREFIX } from "@/features/skills/utils/shared-skills";
import type { SharedSkill, SharedSkillEntry, SkillsRepository } from "@/features/skills/types";
import type { PullRequest, Repository } from "@/types/github";
import type { ChangedFile, CodeTree, TreeEntry } from "@/types/shared";

interface BranchHead {
  commit: { sha: string };
}

interface SkillBlob {
  text: string | null;
}

type SkillBlobs = Record<string, SkillBlob | null>;

interface SkillTextsAnswer {
  data?: { repository: SkillBlobs | null };
}

interface Comparison {
  files?: ChangedFile[];
}

export function skillsRepositoryOptions(repo: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "repository"],
    queryFn: (): Promise<SkillsRepository | null> => getSkillsRepository(repo),
    enabled: repo !== "",
  });
}

export function skillEntriesOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "entries", ref],
    queryFn: (): Promise<SharedSkillEntry[]> => getSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function sharedSkillsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "list", ref],
    queryFn: (): Promise<SharedSkill[]> => getSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function skillTextOptions(repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "text", ref, path],
    queryFn: (): Promise<TextFile | null> => getSkillFile(repo, ref, path),
  });
}

export function skillChangesOptions(repo: string, base: string, head: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "changes", base, head],
    queryFn: (): Promise<ChangedFile[]> => getSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}

export function skillPullsOptions(repo: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "pulls"],
    queryFn: (): Promise<PullRequest[]> => getSkillPulls(repo),
    enabled: repo !== "",
  });
}

export function makeRepositoryUrl(repo: string): string {
  if (!isRepositoryName(repo)) {
    throw new InputError(`스킬 저장소 이름이 잘못됐어요: ${repo}. 소유자/저장소 모양으로 적어 주세요.`);
  }
  return `${GITHUB_API}/repos/${repo}`;
}

async function getSkillsRepository(repo: string): Promise<SkillsRepository | null> {
  const url: string = makeRepositoryUrl(repo);
  const repository: Repository | null = await getOrNull(getRepository(url), [404]);
  if (repository === null) {
    return null;
  }
  return { repository, headSha: await getHeadSha(url, repository.default_branch) };
}

// 커밋이 하나도 없는 빈 저장소면 GitHub 이 404 로 답한다
export async function getHeadSha(url: string, branch: string): Promise<string> {
  const found: BranchHead | null = await getOrNull(api.get<BranchHead>(`${url}/branches/${encodePath(branch)}`), [404]);
  return found === null ? "" : found.commit.sha;
}

// 빈 저장소면 GitHub 이 404 나 409 로 답한다
export async function getTreeFiles(url: string, ref: string): Promise<TreeEntry[]> {
  const found: CodeTree | null = await getOrNull(api.get<CodeTree>(`${url}/git/trees/${encodeURIComponent(ref)}?recursive=1`), [404, 409]);
  if (found === null) {
    return [];
  }
  return found.tree.filter((entry: TreeEntry): boolean => entry.type === "blob");
}

async function getSkillEntries(repo: string, ref: string): Promise<SharedSkillEntry[]> {
  const files: TreeEntry[] = await getTreeFiles(makeRepositoryUrl(repo), ref);
  return findSkillEntries(files.map((file: TreeEntry): string => file.path));
}

async function getSharedSkills(repo: string, ref: string): Promise<SharedSkill[]> {
  const entries: SharedSkillEntry[] = await getSkillEntries(repo, ref);
  if (entries.length === 0) {
    return [];
  }
  const texts: string[] = await getSkillTexts(repo, ref, entries);
  return entries.map((entry: SharedSkillEntry, index: number): SharedSkill => {
    const text: string = texts[index];
    return { ...entry, text, description: getSkillDescription(text) };
  });
}

async function getSkillTexts(repo: string, ref: string, entries: readonly SharedSkillEntry[]): Promise<string[]> {
  const [owner, name]: string[] = repo.split("/");
  const aliases: string[] = entries.map((_: SharedSkillEntry, index: number): string => `e${index}`);
  const variables: Record<string, string> = { owner, name };
  entries.forEach((entry: SharedSkillEntry, index: number): void => {
    variables[aliases[index]] = `${ref}:${entry.path}/SKILL.md`;
  });
  const query: string = makeSkillTextsQuery(aliases);

  // ponytail: 토큰 권한이나 네트워크로 GraphQL 이 막히면 설명 없이 목록만 보여 준다
  const answer: SkillTextsAnswer = await api.post<SkillTextsAnswer>(`${GITHUB_API}/graphql`, { query, variables }).catch((): SkillTextsAnswer => ({}));
  const blobs: SkillBlobs = answer.data?.repository ?? {};
  return aliases.map((alias: string): string => blobs[alias]?.text ?? "");
}

function makeSkillTextsQuery(aliases: readonly string[]): string {
  const parameters: string[] = aliases.map((alias: string): string => `$${alias}: String!`);
  const fields: string[] = aliases.map((alias: string): string => `${alias}: object(expression: $${alias}) { ... on Blob { text } }`);
  return `query($owner: String!, $name: String!, ${parameters.join(", ")}) {
    repository(owner: $owner, name: $name) { ${fields.join(" ")} }
  }`;
}

export function getSkillFile(repo: string, ref: string, path: string): Promise<TextFile | null> {
  return getTextFile(path, ref, makeRepositoryUrl(repo));
}

async function getSkillChanges(repo: string, base: string, head: string): Promise<ChangedFile[]> {
  const range: string = `${encodeURIComponent(base)}...${encodeURIComponent(head)}`;
  const comparison: Comparison = await api.get<Comparison>(`${makeRepositoryUrl(repo)}/compare/${range}`);
  const files: ChangedFile[] = comparison.files ?? [];
  return files.filter((file: ChangedFile): boolean => file.filename.startsWith("skills/"));
}

async function getSkillPulls(repo: string): Promise<PullRequest[]> {
  const pulls: PullRequestResponse[] = await api.get<PullRequestResponse[]>(`${makeRepositoryUrl(repo)}/pulls?state=open&per_page=100`);
  return pulls.map(readPullRequest).filter((pull: PullRequest): boolean => pull.head.ref.startsWith(SKILL_BRANCH_PREFIX));
}
