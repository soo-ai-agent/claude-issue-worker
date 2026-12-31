import { queryOptions } from "@tanstack/react-query";

import { getOrNull, InputError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { encodePath, getTextFile, type TextFile } from "@/lib/github/contents";
import { getSkillDescription } from "@/lib/github/setup";
import {
  findSkillEntries,
  isRepositoryName,
  SKILL_BRANCH_PREFIX,
} from "@/features/skills/utils/shared-skills";
import type { SharedSkill, SharedSkillEntry, SkillsRepository } from "@/features/skills/types";
import type { PullRequest, Repository } from "@/types/github";

export interface TreeFile {
  path: string;
  type: string;
  sha: string;
}

interface SkillFileChange {
  filename: string;
  status: string;
}

interface SkillTextsAnswer {
  data?: { repository: Record<string, { text?: string } | null> | null };
}

export function skillsRepositoryOptions(repo: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "repository"],
    queryFn: () => getSkillsRepository(repo),
    enabled: repo !== "",
  });
}

export function skillEntriesOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "entries", ref],
    queryFn: () => getSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function sharedSkillsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "list", ref],
    queryFn: () => getSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function skillTextOptions(repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "text", ref, path],
    queryFn: () => getSkillFile(repo, ref, path),
  });
}

export function skillChangesOptions(repo: string, base: string, head: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "changes", base, head],
    queryFn: () => getSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}

export function skillPullsOptions(repo: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "pulls"],
    queryFn: () => getSkillPulls(repo),
    enabled: repo !== "",
  });
}

export function makeRepositoryUrl(repo: string): string {
  if (!isRepositoryName(repo)) {
    throw new InputError(
      `스킬 저장소 이름이 잘못됐어요: ${repo}. 소유자/저장소 모양으로 적어 주세요.`,
    );
  }
  return `${GITHUB_API}/repos/${repo}`;
}

async function getSkillsRepository(repo: string): Promise<SkillsRepository | null> {
  const url = makeRepositoryUrl(repo);
  const repository = await getOrNull(api.get<Repository>(url), [404]);
  if (repository === null) {
    return null;
  }
  return { repository, headSha: await getHeadSha(url, repository.default_branch) };
}

// 커밋이 하나도 없는 빈 저장소면 GitHub 이 404 로 답한다
export async function getHeadSha(url: string, branch: string): Promise<string> {
  const found = await getOrNull(
    api.get<{ commit: { sha: string } }>(`${url}/branches/${encodePath(branch)}`),
    [404],
  );
  return found === null ? "" : found.commit.sha;
}

// 빈 저장소면 GitHub 이 404 나 409 로 답한다
export async function getTreeFiles(url: string, ref: string): Promise<TreeFile[]> {
  const tree = await getOrNull(
    api.get<{ tree: TreeFile[] }>(`${url}/git/trees/${encodeURIComponent(ref)}?recursive=1`),
    [404, 409],
  );
  if (tree === null) {
    return [];
  }
  return tree.tree.filter((entry) => entry.type === "blob");
}

async function getSkillEntries(repo: string, ref: string): Promise<SharedSkillEntry[]> {
  const files = await getTreeFiles(makeRepositoryUrl(repo), ref);
  return findSkillEntries(files.map((file) => file.path));
}

async function getSharedSkills(repo: string, ref: string): Promise<SharedSkill[]> {
  const entries = await getSkillEntries(repo, ref);
  if (entries.length === 0) {
    return [];
  }
  const texts = await getSkillTexts(repo, ref, entries);
  return entries.map((entry, index) => {
    const text = texts[index];
    return { ...entry, text, description: getSkillDescription(text) };
  });
}

async function getSkillTexts(
  repo: string,
  ref: string,
  entries: SharedSkillEntry[],
): Promise<string[]> {
  const [owner, name] = repo.split("/");
  const aliases = entries.map((_, index) => `e${index}`);
  const variables: Record<string, string> = { owner, name };
  entries.forEach((entry, index) => {
    variables[aliases[index]] = `${ref}:${entry.path}/SKILL.md`;
  });
  const query = makeSkillTextsQuery(aliases);

  // ponytail: 토큰 권한이나 네트워크로 GraphQL 이 막히면 설명 없이 목록만 보여 준다
  const answer = await api
    .post<SkillTextsAnswer>(`${GITHUB_API}/graphql`, { query, variables })
    .catch(() => null);
  const files = answer?.data?.repository;
  return aliases.map((alias) => files?.[alias]?.text ?? "");
}

function makeSkillTextsQuery(aliases: string[]): string {
  const parameters = aliases.map((alias) => `$${alias}: String!`);
  const fields = aliases.map(
    (alias) => `${alias}: object(expression: $${alias}) { ... on Blob { text } }`,
  );
  return `query($owner: String!, $name: String!, ${parameters.join(", ")}) {
    repository(owner: $owner, name: $name) { ${fields.join(" ")} }
  }`;
}

export function getSkillFile(repo: string, ref: string, path: string): Promise<TextFile | null> {
  return getTextFile(path, ref, makeRepositoryUrl(repo));
}

async function getSkillChanges(
  repo: string,
  base: string,
  head: string,
): Promise<SkillFileChange[]> {
  const range = `${encodeURIComponent(base)}...${encodeURIComponent(head)}`;
  const comparison = await api.get<{ files?: SkillFileChange[] }>(
    `${makeRepositoryUrl(repo)}/compare/${range}`,
  );
  const files = comparison.files ?? [];
  return files.filter((file) => file.filename.startsWith("skills/"));
}

async function getSkillPulls(repo: string): Promise<PullRequest[]> {
  const pulls = await api.get<PullRequest[]>(
    `${makeRepositoryUrl(repo)}/pulls?state=open&per_page=100`,
  );
  return pulls.filter((pull) => pull.head.ref.startsWith(SKILL_BRANCH_PREFIX));
}
