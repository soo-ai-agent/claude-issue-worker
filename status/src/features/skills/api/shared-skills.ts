// 스킬 저장소에서 스킬 목록, 스킬 글, 바뀐 파일, 열린 PR 을 읽는다
import { queryOptions } from "@tanstack/react-query";

import { getOrNull, InputError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { fetchTextFile, type TextFile } from "@/lib/github/contents";
import {
  findSkillEntries,
  isRepositoryName,
  readNameAndDescription,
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
    queryFn: () => fetchSkillsRepository(repo),
    enabled: repo !== "",
  });
}

export function skillEntriesOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "entries", ref],
    queryFn: () => fetchSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function sharedSkillsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "list", ref],
    queryFn: () => fetchSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function skillTextOptions(repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "text", ref, path],
    queryFn: () => fetchSkillText(repo, ref, path),
  });
}

export function skillChangesOptions(repo: string, base: string, head: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "changes", base, head],
    queryFn: () => fetchSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}

export function skillPullsOptions(repo: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "pulls"],
    queryFn: () => fetchSkillPulls(repo),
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

// 저장소가 없거나 볼 수 없으면 null 이다
async function fetchSkillsRepository(repo: string): Promise<SkillsRepository | null> {
  const url = makeRepositoryUrl(repo);
  const repository = await getOrNull(api.get<Repository>(url), [404]);
  if (repository === null) {
    return null;
  }
  return { repository, headSha: await fetchHeadSha(url, repository.default_branch) };
}

// 브랜치의 마지막 커밋 번호. 커밋이 하나도 없는 빈 저장소면 빈 글자다
export async function fetchHeadSha(url: string, branch: string): Promise<string> {
  const branchPath = branch.split("/").map(encodeURIComponent).join("/");
  const found = await getOrNull(
    api.get<{ commit: { sha: string } }>(`${url}/branches/${branchPath}`),
    [404],
  );
  return found === null ? "" : found.commit.sha;
}

// 저장소의 모든 파일. 빈 저장소는 GitHub 이 404 나 409 로 답하므로 빈 목록으로 본다
export async function fetchTreeFiles(url: string, ref: string): Promise<TreeFile[]> {
  const tree = await getOrNull(
    api.get<{ tree: TreeFile[] }>(`${url}/git/trees/${encodeURIComponent(ref)}?recursive=1`),
    [404, 409],
  );
  if (tree === null) {
    return [];
  }
  return tree.tree.filter((entry) => entry.type === "blob");
}

async function fetchSkillEntries(repo: string, ref: string): Promise<SharedSkillEntry[]> {
  const files = await fetchTreeFiles(makeRepositoryUrl(repo), ref);
  return findSkillEntries(files.map((file) => file.path));
}

async function fetchSharedSkills(repo: string, ref: string): Promise<SharedSkill[]> {
  const entries = await fetchSkillEntries(repo, ref);
  if (entries.length === 0) {
    return [];
  }
  const texts = await fetchSkillTexts(repo, ref, entries);
  return entries.map((entry, index) => {
    const text = texts[index];
    return { ...entry, text, description: readNameAndDescription(text).description };
  });
}

// 모든 스킬의 SKILL.md 를 요청 하나로 읽는다. 스킬마다 e0, e1, … 이라는 이름으로 묻고 같은 이름으로 답을 받는다
async function fetchSkillTexts(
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

  const parameters = aliases.map((alias) => `$${alias}: String!`);
  const fields = aliases.map(
    (alias) => `${alias}: object(expression: $${alias}) { ... on Blob { text } }`,
  );
  const query = `query($owner: String!, $name: String!, ${parameters.join(", ")}) {
    repository(owner: $owner, name: $name) { ${fields.join(" ")} }
  }`;

  // ponytail: 토큰 권한이나 네트워크로 GraphQL 이 막히면 설명 없이 목록만 보여 준다
  const answer = await api
    .post<SkillTextsAnswer>(`${GITHUB_API}/graphql`, { query, variables })
    .catch(() => null);
  const files = answer?.data?.repository;
  return aliases.map((alias) => files?.[alias]?.text ?? "");
}

export function fetchSkillText(repo: string, ref: string, path: string): Promise<TextFile | null> {
  return fetchTextFile(path, ref, makeRepositoryUrl(repo));
}

async function fetchSkillChanges(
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

async function fetchSkillPulls(repo: string): Promise<PullRequest[]> {
  const pulls = await api.get<PullRequest[]>(
    `${makeRepositoryUrl(repo)}/pulls?state=open&per_page=100`,
  );
  // 이 대시보드가 여는 브랜치는 skills/ 로 시작한다
  return pulls.filter((pull) => pull.head.ref.startsWith("skills/"));
}
