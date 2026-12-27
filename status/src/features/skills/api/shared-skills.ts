import { queryOptions } from "@tanstack/react-query";

import { ApiError, InputError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { getContentsPath, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { readNameAndDescription, isGroupName, isRepositoryName, isLoadedSkillName, isSkillName, isSkillPathPart, makePurposeTemplate, makeSkillBranchName, findSkillEntries, makeSkillTemplate } from "@/features/skills/utils/shared-skills";
import { type SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { PullRequest } from "@/types/github/pull-request";
import type { Repository } from "@/types/github/repository";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillFileChange } from "@/features/skills/types/skill-file-change";
import type { SkillChange } from "@/features/skills/types/skill-change";

export const sharedSkillsQueryKeys = {
  all: (repo: string) => ["shared-skills", repo] as const,
  repository: (repo: string) => ["shared-skills", repo, "repository"] as const,
  entries: (repo: string, ref: string) => ["shared-skills", repo, "entries", ref] as const,
  list: (repo: string, ref: string) => ["shared-skills", repo, "list", ref] as const,
  text: (repo: string, ref: string, path: string) => ["shared-skills", repo, "text", ref, path] as const,
  changes: (repo: string, base: string, head: string) => ["shared-skills", repo, "changes", base, head] as const,
  pulls: (repo: string) => ["shared-skills", repo, "pulls"] as const,
};

type BlobTexts = Readonly<Record<string, { readonly text?: string } | null>>;

interface GraphQLBlobs {
  readonly data?: { readonly repository: BlobTexts | null };
  readonly errors?: readonly { readonly message: string }[];
}

interface TreeEntry {
  readonly path: string;
  readonly type: string;
  readonly sha: string;
}

const SKILL_FILE_NAME_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

const ACTION_LABELS: Readonly<Record<SkillAction, string>> = {
  [SkillAction.CREATE]: "만들기",
  [SkillAction.UPDATE]: "고치기",
  [SkillAction.DELETE]: "지우기",
};

const SEED_README = `# 공유 스킬

여러 작업 저장소가 함께 쓰는 Claude 스킬 저장소예요.

\`\`\`text
skills/
  <그룹>/<이름>/SKILL.md    에이전트가 읽는 스킬. 머리말에 name 과 description 을 적어요
  <그룹>/<이름>/PURPOSE.md  이 스킬을 왜 두는지, 어디서 왔는지
\`\`\`

- 스킬 이름은 그룹이 달라도 저장소 전체에서 겹치지 않게 지어요.
- 작업 저장소의 .github/claude.yml 에 CLAUDE_SKILLS_REPO, CLAUDE_SKILLS_REF, CLAUDE_SKILLS_GROUPS 를 적으면 엔진이 실행마다 내려받아 써요.
- 대시보드에서 고치면 기본 브랜치에 바로 올리지 않고 skills/ 로 시작하는 브랜치와 PR 로 올려요.
`;

function makeRepositoryUrl(repo: string): string {
  if (!isRepositoryName(repo)) {
    throw new InputError(`스킬 저장소 이름이 잘못됐어요: ${repo}. 소유자/저장소 모양으로 적어 주세요.`);
  }
  return `${GITHUB_API}/repos/${repo}`;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function isEmptyRepositoryError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 409);
}

async function fetchHeadSha(url: string, branch: string): Promise<string> {
  try {
    const found = await api.get<{ commit: { sha: string } }>(`${url}/branches/${encodePath(branch)}`);
    return found.commit.sha;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return "";
    }
    throw error;
  }
}

async function fetchTreeFiles(url: string, ref: string): Promise<readonly TreeEntry[]> {
  try {
    const tree = await api.get<{ tree: TreeEntry[] }>(`${url}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
    return tree.tree.filter((entry) => entry.type === "blob");
  } catch (error) {
    if (isEmptyRepositoryError(error)) {
      return [];
    }
    throw error;
  }
}

async function fetchSkillsRepository(repo: string): Promise<SkillsRepository | null> {
  const url = makeRepositoryUrl(repo);
  let repository: Repository;
  try {
    repository = await api.get<Repository>(url);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
  return { repository: repository, headSha: await fetchHeadSha(url, repository.default_branch) };
}

async function fetchSkillEntries(repo: string, ref: string): Promise<readonly SharedSkillEntry[]> {
  const tree = await fetchTreeFiles(makeRepositoryUrl(repo), ref);
  return findSkillEntries(tree.map((entry) => entry.path));
}

function makeSkillTextsQuery(aliases: readonly string[]): string {
  const parameters = aliases.map((alias) => `$${alias}: String!`).join(", ");
  const fields = aliases.map((alias) => `${alias}: object(expression: $${alias}) { ... on Blob { text } }`).join(" ");
  return `query($owner: String!, $name: String!, ${parameters}) {
    repository(owner: $owner, name: $name) { ${fields} }
  }`;
}

async function fetchSharedSkills(repo: string, ref: string): Promise<readonly SharedSkill[]> {
  const entries = await fetchSkillEntries(repo, ref);
  if (entries.length === 0) {
    return [];
  }
  const [owner, name] = repo.split("/");
  const aliases = entries.map((_, index) => `e${index}`);
  const variables: Record<string, string> = { owner: owner, name: name };
  entries.forEach((entry, index) => {
    variables[aliases[index]] = `${ref}:${entry.path}/SKILL.md`;
  });
  // ponytail: 토큰 권한이나 네트워크로 GraphQL 이 막히면 설명 없이 목록만 보여 준다
  const result = await api
    .post<GraphQLBlobs>(`${GITHUB_API}/graphql`, { query: makeSkillTextsQuery(aliases), variables: variables })
    .catch((): null => null);
  const blobs: BlobTexts = result?.data?.repository ?? {};
  return entries.map((entry, index): SharedSkill => {
    const text = blobs[aliases[index]]?.text ?? "";
    return { ...entry, description: readNameAndDescription(text).description, text: text };
  });
}

export function fetchSkillText(repo: string, ref: string, path: string): Promise<TextFile | null> {
  return fetchTextFile(path, ref, makeRepositoryUrl(repo));
}

async function fetchSkillChanges(repo: string, base: string, head: string): Promise<readonly SkillFileChange[]> {
  const comparison = await api.get<{ files?: SkillFileChange[] }>(
      `${makeRepositoryUrl(repo)}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`,
    );
  return (comparison.files ?? []).filter((file) => file.filename.startsWith("skills/"));
}

async function fetchSkillPulls(repo: string): Promise<readonly PullRequest[]> {
  const pulls = await api.get<PullRequest[]>(`${makeRepositoryUrl(repo)}/pulls?state=open&per_page=100`);
  return pulls.filter((pull) => pull.head.ref.startsWith("skills/"));
}

export async function createSkillsRepository(repo: string) {
  const url = makeRepositoryUrl(repo);
  const [owner, name] = repo.split("/");
  const user = await api.get<{ login: string }>(`${GITHUB_API}/user`);
  const createPath = user.login.toLowerCase() === owner.toLowerCase()
    ? `${GITHUB_API}/user/repos`
    : `${GITHUB_API}/orgs/${encodeURIComponent(owner)}/repos`;
  await api.post(createPath, { name: name, private: true, auto_init: true, description: "에이전트가 함께 쓰는 스킬" });
  // auto_init 이 README 를 이미 만들어 두므로 그 sha 를 보내야 덮어쓸 수 있다
  const readme = await fetchTextFile("README.md", null, url);
  const seeds: readonly (readonly [string, string, string | null])[] = [
    ["README.md", SEED_README, readme?.sha ?? null],
    ["skills/common/example/SKILL.md", makeSkillTemplate("example", "예시 스킬. 이 폴더를 본떠 새 스킬을 만들어요."), null],
    ["skills/common/example/PURPOSE.md", makePurposeTemplate("example"), null],
  ];
  for (const [path, text, sha] of seeds) {
    await saveTextFile({
      path: path, text: text, sha: sha, message: `docs:${path} 추가`, branch: null, repositoryApiUrl: url,
    });
  }
}

function getSkillFolder(change: SkillChange): string {
  return `skills/${change.group}/${change.name}/`;
}

function checkSkillName(change: SkillChange) {
  const isNameOk = change.action === SkillAction.CREATE
    ? isGroupName(change.group) && isSkillName(change.name)
    : isSkillPathPart(change.group) && isLoadedSkillName(change.name);
  if (!isNameOk) {
    throw new InputError(`스킬 그룹이나 이름이 잘못됐어요: ${change.group}/${change.name}`);
  }
}

function checkSkillFilePaths(change: SkillChange) {
  const folder = getSkillFolder(change);
  for (const file of change.files) {
    if (!file.path.startsWith(folder) || !SKILL_FILE_NAME_PATTERN.test(file.path.slice(folder.length))) {
      throw new InputError(`스킬 폴더 밖의 파일이에요: ${file.path}`);
    }
  }
}

function checkNameIsFree(name: string, baseTree: readonly TreeEntry[]) {
  const entries = findSkillEntries(baseTree.map((entry) => entry.path));
  const same = entries.find((entry) => entry.name === name);
  if (same !== undefined) {
    throw new InputError(`기본 브랜치의 ${same.path} 에 같은 이름의 스킬이 있어요. 그룹이 달라도 이름은 겹치면 안 돼요.`);
  }
}

async function deleteFiles(files: readonly TreeEntry[], url: string, branch: string, message: string) {
  for (const file of files) {
    await api.delete(getContentsPath(file.path, null, url), { message: message, sha: file.sha, branch: branch });
  }
}

async function saveFiles(files: SkillChange["files"], url: string, branch: string, message: string) {
  for (const file of files) {
    const found = await fetchTextFile(file.path, branch, url);
    await saveTextFile({
      path: file.path, text: file.text, sha: found?.sha ?? null,
      message: message, branch: branch, repositoryApiUrl: url,
    });
  }
}

function makePullBody(change: SkillChange, changedFiles: readonly { readonly path: string }[]): string {
  const label = ACTION_LABELS[change.action];
  const fileLines = changedFiles.map((file) => `- ${label}: \`${file.path}\``);
  return `대시보드에서 ${change.group} 그룹의 ${change.name} 스킬을 바꿔요.\n\n${fileLines.join("\n")}\n`;
}

export async function saveSkillChange(change: SkillChange): Promise<string> {
  checkSkillName(change);
  const url = makeRepositoryUrl(change.repo);
  const repository = await api.get<Repository>(url);
  checkSkillFilePaths(change);

  const base = repository.default_branch;
  const baseSha = await fetchHeadSha(url, base);
  if (baseSha === "") {
    throw new InputError(`스킬 저장소의 기본 브랜치 ${base} 에 커밋이 없어 PR 을 열 수 없어요.`);
  }
  const baseTree = await fetchTreeFiles(url, baseSha);
  if (change.action === SkillAction.CREATE) {
    checkNameIsFree(change.name, baseTree);
  }
  const folder = getSkillFolder(change);
  const oldFiles = baseTree.filter((entry) => entry.path.startsWith(folder));
  const isDelete = change.action === SkillAction.DELETE;
  if (isDelete && oldFiles.length === 0) {
    throw new InputError(`기본 브랜치에 ${folder} 가 없어 지울 파일이 없어요.`);
  }

  const branch = makeSkillBranchName(change.action, change.name, new Date());
  await api.post(`${url}/git/refs`, { ref: `refs/heads/${branch}`, sha: baseSha });
  const label = ACTION_LABELS[change.action];
  const message = `docs:${change.name} 스킬 ${label}`;
  if (isDelete) {
    await deleteFiles(oldFiles, url, branch, message);
  } else {
    await saveFiles(change.files, url, branch, message);
  }
  const pull = await api.post<PullRequest>(`${url}/pulls`, {
    title: `스킬 ${change.name} ${label}`,
    head: branch,
    base: base,
    body: makePullBody(change, isDelete ? oldFiles : change.files),
  });
  return pull.html_url;
}

export function skillsRepositoryOptions(repo: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.repository(repo),
    queryFn: () => fetchSkillsRepository(repo),
    enabled: repo !== "",
  });
}

export function skillEntriesOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.entries(repo, ref),
    queryFn: () => fetchSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function sharedSkillsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.list(repo, ref),
    queryFn: () => fetchSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

export function skillTextOptions(repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.text(repo, ref, path),
    queryFn: () => fetchSkillText(repo, ref, path),
  });
}

export function skillChangesOptions(repo: string, base: string, head: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.changes(repo, base, head),
    queryFn: () => fetchSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}

export function skillPullsOptions(repo: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.pulls(repo),
    queryFn: () => fetchSkillPulls(repo),
    enabled: repo !== "",
  });
}
