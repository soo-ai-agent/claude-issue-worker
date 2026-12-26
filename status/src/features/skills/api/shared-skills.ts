import { queryOptions } from "@tanstack/react-query";

import { ApiError, InputError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { contentsPath, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { frontmatterOf, isGroupName, isRepositoryName, isLoadedSkillName, isSkillName, isSkillPathPart, purposeTemplate, skillBranchName, skillEntriesOf, skillTemplate } from "@/features/skills/utils/shared-skills";
import { type SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { PullRequest } from "@/types/github/pull-request";
import type { Repository } from "@/types/github/repository";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillFileChange } from "@/features/skills/types/skill-file-change";
import type { SkillChange } from "@/features/skills/types/skill-change";

// 모든 키가 저장소 이름 아래에 있어, 바꾼 뒤 그 저장소의 것만 한 번에 다시 읽는다
export const sharedSkillsQueryKeys = {
  all: (repo: string) => ["shared-skills", repo] as const,
  repository: (repo: string) => ["shared-skills", repo, "repository"] as const,
  entries: (repo: string, ref: string) => ["shared-skills", repo, "entries", ref] as const,
  list: (repo: string, ref: string) => ["shared-skills", repo, "list", ref] as const,
  text: (repo: string, ref: string, path: string) => ["shared-skills", repo, "text", ref, path] as const,
  changes: (repo: string, base: string, head: string) => ["shared-skills", repo, "changes", base, head] as const,
  pulls: (repo: string) => ["shared-skills", repo, "pulls"] as const,
};

interface GraphQLBlobs {
  readonly data?: { readonly repository: Readonly<Record<string, { text?: string } | null>> | null };
  readonly errors?: readonly { readonly message: string }[];
}

interface TreeEntry {
  readonly path: string;
  readonly type: string;
  readonly sha: string;
}

const ACTION_LABELS: Readonly<Record<SkillAction, string>> = {
  [SkillAction.CREATE]: "만들기",
  [SkillAction.UPDATE]: "고치기",
  [SkillAction.DELETE]: "지우기",
};

const SEED_README: string = `# 공유 스킬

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

// 저장소 이름은 주소에 그대로 들어가므로 모양이 맞을 때만 주소를 만든다
function repositoryUrlOf(repo: string): string {
  if (!isRepositoryName(repo)) {
    throw new InputError(`스킬 저장소 이름이 잘못됐어요: ${repo}. 소유자/저장소 모양으로 적어 주세요.`);
  }
  return `${GITHUB_API}/repos/${repo}`;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function headShaOf(url: string, branch: string): Promise<string> {
  try {
    const found: { commit: { sha: string } } = await api.get(`${url}/branches/${encodePath(branch)}`);
    return found.commit.sha;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return "";
    }
    throw error;
  }
}

// 커밋이 없는 저장소는 GitHub 이 404 나 409 로 답한다
async function treeOf(url: string, ref: string): Promise<readonly TreeEntry[]> {
  try {
    const tree: { tree: TreeEntry[] } = await api.get(`${url}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
    return tree.tree.filter((entry: TreeEntry): boolean => entry.type === "blob");
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return [];
    }
    throw error;
  }
}

/** 스킬 저장소를 읽습니다. 없거나 토큰이 볼 수 없으면 null 입니다. */
async function fetchSkillsRepository(repo: string): Promise<SkillsRepository | null> {
  const url: string = repositoryUrlOf(repo);
  let repository: Repository;
  try {
    repository = await api.get<Repository>(url);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
  return { repository: repository, headSha: await headShaOf(url, repository.default_branch) };
}

/** ref 의 skills/ 아래 스킬입니다. 그룹은 이 목록에서 나옵니다. */
async function fetchSkillEntries(repo: string, ref: string): Promise<readonly SharedSkillEntry[]> {
  const tree: readonly TreeEntry[] = await treeOf(repositoryUrlOf(repo), ref);
  return skillEntriesOf(tree.map((entry: TreeEntry): string => entry.path));
}

/** ref 의 모든 스킬과 SKILL.md 의 설명입니다. */
async function fetchSharedSkills(repo: string, ref: string): Promise<readonly SharedSkill[]> {
  const entries: readonly SharedSkillEntry[] = await fetchSkillEntries(repo, ref);
  if (entries.length === 0) {
    return [];
  }
  // SKILL.md 를 하나씩 받으면 스킬 수만큼 요청이 가므로 GraphQL 한 번으로 모두 읽는다
  const [owner, name] = repo.split("/");
  const aliases: string[] = entries.map((_: SharedSkillEntry, index: number): string => `e${index}`);
  const query: string = `query($owner: String!, $name: String!, ${aliases.map((alias: string): string => `$${alias}: String!`).join(", ")}) {
    repository(owner: $owner, name: $name) { ${aliases.map((alias: string): string => `${alias}: object(expression: $${alias}) { ... on Blob { text } }`).join(" ")} }
  }`;
  const variables: Record<string, string> = { owner: owner, name: name };
  entries.forEach((entry: SharedSkillEntry, index: number): void => {
    variables[`e${index}`] = `${ref}:${entry.path}/SKILL.md`;
  });
  // ponytail: 설명은 덧붙이는 정보라, GraphQL 이 막히면(토큰 권한, 네트워크) 설명 없이 목록만 보여 준다
  const result: GraphQLBlobs | null = await api.post<GraphQLBlobs, unknown>(`${GITHUB_API}/graphql`, { query: query, variables: variables })
    .catch((): null => null);
  const blobs: Readonly<Record<string, { text?: string } | null>> = result?.data?.repository ?? {};
  return entries.map((entry: SharedSkillEntry, index: number): SharedSkill => {
    const text: string = blobs[`e${index}`]?.text ?? "";
    return { ...entry, description: frontmatterOf(text).description, text: text };
  });
}

export function fetchSkillText(repo: string, ref: string, path: string): Promise<TextFile | null> {
  return fetchTextFile(path, ref, repositoryUrlOf(repo));
}

/** base 에서 head 까지 skills/ 아래에서 바뀐 파일입니다. */
async function fetchSkillChanges(repo: string, base: string, head: string): Promise<readonly SkillFileChange[]> {
  const comparison: { files?: SkillFileChange[] } = await api.get(
    `${repositoryUrlOf(repo)}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`,
  );
  return (comparison.files ?? []).filter((file: SkillFileChange): boolean => file.filename.startsWith("skills/"));
}

/** 대시보드가 연, 아직 열린 스킬 PR 입니다. */
async function fetchSkillPulls(repo: string): Promise<readonly PullRequest[]> {
  const pulls: PullRequest[] = await api.get(`${repositoryUrlOf(repo)}/pulls?state=open&per_page=100`);
  return pulls.filter((pull: PullRequest): boolean => pull.head.ref.startsWith("skills/"));
}

/**
 * 비공개 스킬 저장소를 만들고 README 와 예시 스킬을 기본 브랜치에 올립니다.
 *
 * 소유자가 토큰의 사용자면 내 저장소로, 아니면 그 조직의 저장소로 만듭니다.
 */
export async function createSkillsRepository(repo: string): Promise<void> {
  const url: string = repositoryUrlOf(repo);
  const [owner, name] = repo.split("/");
  const user: { login: string } = await api.get(`${GITHUB_API}/user`);
  const createPath: string = user.login.toLowerCase() === owner.toLowerCase()
    ? `${GITHUB_API}/user/repos`
    : `${GITHUB_API}/orgs/${encodeURIComponent(owner)}/repos`;
  await api.post(createPath, { name: name, private: true, auto_init: true, description: "에이전트가 함께 쓰는 스킬" });
  // auto_init 이 만든 README 를 이 저장소의 구조 설명으로 바꾼다
  const readme: TextFile | null = await fetchTextFile("README.md", null, url);
  const seeds: readonly (readonly [string, string, string | null])[] = [
    ["README.md", SEED_README, readme === null ? null : readme.sha],
    ["skills/common/example/SKILL.md", skillTemplate("example", "예시 스킬. 이 폴더를 본떠 새 스킬을 만들어요."), null],
    ["skills/common/example/PURPOSE.md", purposeTemplate("example"), null],
  ];
  for (const [path, text, sha] of seeds) {
    await saveTextFile({
      path: path, text: text, sha: sha, message: `docs:${path} 추가`, branch: null, repositoryUrl: url,
    });
  }
}

/**
 * 스킬 하나를 바꾸는 브랜치를 기본 브랜치에서 따고, 그 브랜치에 커밋한 뒤 PR 을 엽니다.
 *
 * @returns 연 PR 의 주소.
 */
export async function saveSkillChange(change: SkillChange): Promise<string> {
  // 새 스킬은 엄격한 이름만 받고, 이미 있는 스킬은 엔진이 싣는 이름이면 고치고 지울 수 있다
  const isNameOk: boolean = change.action === SkillAction.CREATE
    ? isGroupName(change.group) && isSkillName(change.name)
    : isSkillPathPart(change.group) && isLoadedSkillName(change.name);
  if (!isNameOk) {
    throw new InputError(`스킬 그룹이나 이름이 잘못됐어요: ${change.group}/${change.name}`);
  }
  const url: string = repositoryUrlOf(change.repo);
  const repository: Repository = await api.get<Repository>(url);
  const base: string = repository.default_branch;
  const folder: string = `skills/${change.group}/${change.name}/`;
  // 파일 이름은 주소의 경로가 되므로 스킬 폴더 바로 아래 이름만 받는다
  for (const file of change.files) {
    if (!file.path.startsWith(folder) || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(file.path.slice(folder.length))) {
      throw new InputError(`스킬 폴더 밖의 파일이에요: ${file.path}`);
    }
  }
  const baseSha: string = await headShaOf(url, base);
  if (baseSha === "") {
    throw new InputError(`스킬 저장소의 기본 브랜치 ${base} 에 커밋이 없어 PR 을 열 수 없어요.`);
  }
  // 브랜치를 딴 커밋의 파일 목록. 이름 겹침 검사와 지우기에 쓴다
  const baseTree: readonly TreeEntry[] = await treeOf(url, baseSha);
  if (change.action === SkillAction.CREATE) {
    const same: SharedSkillEntry | undefined = skillEntriesOf(baseTree.map((entry: TreeEntry): string => entry.path))
      .find((entry: SharedSkillEntry): boolean => entry.name === change.name);
    if (same !== undefined) {
      throw new InputError(`기본 브랜치의 ${same.path} 에 같은 이름의 스킬이 있어요. 그룹이 달라도 이름은 겹치면 안 돼요.`);
    }
  }
  const deleted: TreeEntry[] = baseTree.filter((entry: TreeEntry): boolean => entry.path.startsWith(folder));
  if (change.action === SkillAction.DELETE && deleted.length === 0) {
    throw new InputError(`기본 브랜치에 ${folder} 가 없어 지울 파일이 없어요.`);
  }
  const branch: string = skillBranchName(change.action, change.name, new Date());
  await api.post(`${url}/git/refs`, { ref: `refs/heads/${branch}`, sha: baseSha });
  const label: string = ACTION_LABELS[change.action];
  const message: string = `docs:${change.name} 스킬 ${label}`;
  let paths: string[];
  if (change.action === SkillAction.DELETE) {
    for (const file of deleted) {
      await api.delete(contentsPath(file.path, null, url), { message: message, sha: file.sha, branch: branch });
    }
    paths = deleted.map((file: TreeEntry): string => file.path);
  } else {
    for (const file of change.files) {
      const found: TextFile | null = await fetchTextFile(file.path, branch, url);
      await saveTextFile({
        path: file.path, text: file.text, sha: found === null ? null : found.sha,
        message: message, branch: branch, repositoryUrl: url,
      });
    }
    paths = change.files.map((file: { path: string }): string => file.path);
  }
  const pull: PullRequest = await api.post(`${url}/pulls`, {
    title: `스킬 ${change.name} ${label}`,
    head: branch,
    base: base,
    body: `대시보드에서 ${change.group} 그룹의 ${change.name} 스킬을 바꿔요.\n\n${paths.map((path: string): string => `- ${label}: \`${path}\``).join("\n")}\n`,
  });
  return pull.html_url;
}

/** 스킬 저장소 조회의 옵션입니다. repo 가 빈 글자면 읽지 않습니다. */
export function skillsRepositoryOptions(repo: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.repository(repo),
    queryFn: (): Promise<SkillsRepository | null> => fetchSkillsRepository(repo),
    enabled: repo !== "",
  });
}

/** ref 의 스킬 폴더 목록 조회의 옵션입니다. 그룹 고르기에 씁니다. repo 나 ref 가 빈 글자면 읽지 않습니다. */
export function skillEntriesOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.entries(repo, ref),
    queryFn: (): Promise<readonly SharedSkillEntry[]> => fetchSkillEntries(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

/** ref 의 모든 공유 스킬과 설명 조회의 옵션입니다. repo 나 ref 가 빈 글자면 읽지 않습니다. */
export function sharedSkillsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.list(repo, ref),
    queryFn: (): Promise<readonly SharedSkill[]> => fetchSharedSkills(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

/** 스킬 저장소의 글 파일 하나 조회의 옵션입니다. */
export function skillTextOptions(repo: string, ref: string, path: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.text(repo, ref, path),
    queryFn: (): Promise<TextFile | null> => fetchSkillText(repo, ref, path),
  });
}

/** base 에서 head 까지 바뀐 스킬 파일 조회의 옵션입니다. base 와 head 가 같거나 비면 읽지 않습니다. */
export function skillChangesOptions(repo: string, base: string, head: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.changes(repo, base, head),
    queryFn: (): Promise<readonly SkillFileChange[]> => fetchSkillChanges(repo, base, head),
    enabled: base !== "" && head !== "" && base !== head,
  });
}

/** 아직 열린 스킬 PR 조회의 옵션입니다. repo 가 빈 글자면 읽지 않습니다. */
export function skillPullsOptions(repo: string) {
  return queryOptions({
    queryKey: sharedSkillsQueryKeys.pulls(repo),
    queryFn: (): Promise<readonly PullRequest[]> => fetchSkillPulls(repo),
    enabled: repo !== "",
  });
}
