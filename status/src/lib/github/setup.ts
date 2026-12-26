import { queryOptions } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-error";
import { GITHUB_API, api } from "@/lib/api-client";
import { fetchFolder, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { SETTINGS_PATH } from "@/lib/github/settings";
import { REPOSITORY } from "@/config/dashboard";
import type { ContentEntry } from "@/types/github/content-entry";
import type { RateLimit } from "@/types/github/rate-limit";
import type { Repository } from "@/types/github/repository";
import type { SecretList } from "@/types/github/secret-list";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowList } from "@/types/github/workflow-list";

const MCP_PATH: string = ".mcp.json";
const BUNDLE_PATHS: readonly string[] = [SETTINGS_PATH, MCP_PATH];

const setupQueryKeys = {
  install: ["install-check"] as const,
  agents: ["agents"] as const,
  skills: (addDirs: string) => ["skills", addDirs] as const,
  mcp: ["mcp"] as const,
  githubTest: ["github-test"] as const,
};

/** 엔진이 돌려면 작업 저장소에 있어야 하는 것들입니다. secret 은 관리자 토큰이 아니면 알 수 없어 null 입니다. */
export interface InstallCheck {
  readonly workflows: readonly Workflow[];
  readonly hasSettings: boolean;
  readonly hasLabel: boolean;
  readonly hasSecret: boolean | null;
}

async function existsOrNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) {
      return null;
    }
    throw error;
  }
}

async function fetchInstallCheck(): Promise<InstallCheck> {
  const workflowsRequest: Promise<WorkflowList> = api.get<WorkflowList>("/actions/workflows?per_page=100");
  const settingsRequest: Promise<TextFile | null> = fetchTextFile(SETTINGS_PATH, null);
  const labelRequest: Promise<unknown> = existsOrNull(api.get<unknown>("/labels/claude"));
  const secretsRequest: Promise<SecretList | null> = existsOrNull(api.get<SecretList>("/actions/secrets?per_page=100"));
  const secrets: SecretList | null = await secretsRequest;
  return {
    workflows: (await workflowsRequest).workflows,
    hasSettings: (await settingsRequest) !== null,
    hasLabel: (await labelRequest) !== null,
    hasSecret: secrets === null
      ? null
      : secrets.secrets.some((secret: { name: string }): boolean => secret.name === "CLAUDE_CODE_OAUTH_TOKEN"),
  };
}

export interface GitHubTest {
  readonly repository: Repository;
  readonly remaining: number;
  readonly limit: number;
}

/** 토큰으로 저장소와 남은 요청 수를 읽어 봅니다. 실패하면 ApiError 를 그대로 던집니다. */
async function testGitHub(): Promise<GitHubTest> {
  const repository: Repository = await api.get<Repository>("");
  const rate: RateLimit = await api.get<RateLimit>(`${GITHUB_API}/rate_limit`);
  return { repository: repository, remaining: rate.rate.remaining, limit: rate.rate.limit };
}

/** .claude/agents 의 역할 이름입니다. */
async function fetchAgents(): Promise<readonly string[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(".claude/agents", null);
  return entries
    .filter((entry: ContentEntry): boolean => entry.type === "file" && entry.name.endsWith(".md"))
    .map((entry: ContentEntry): string => entry.name.replace(/\.md$/, ""));
}

export interface Skill {
  readonly name: string;
  readonly description: string;
}

/** SKILL.md 머리말(--- 사이)의 description 줄입니다. 여러 줄로 쓴 설명(>, |)은 다음 줄들을 잇습니다. */
export function descriptionOf(text: string): string {
  const head: string = text.startsWith("---") ? text.split("\n---")[0] : "";
  const lines: string[] = head.split("\n");
  const start: number = lines.findIndex((line: string): boolean => line.startsWith("description:"));
  if (start === -1) {
    return "";
  }
  const first: string = lines[start].slice("description:".length).trim();
  // ponytail: YAML 블록 표시(>, |, >-, |+ 등)만 알아보고, 나머지는 한 줄 값으로 읽는다
  if (!/^[>|][+-]?$/.test(first) && first !== "") {
    return first.replace(/^["']|["']$/g, "");
  }
  const rest: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith(" ")) {
      break;
    }
    rest.push(line.trim());
  }
  return rest.join(" ");
}

/**
 * 로컬 스킬입니다. 엔진처럼 맨 위 .claude/skills 와 CLAUDE_ADD_DIRS 폴더마다의 .claude/skills 를 읽고,
 * 이름이 겹치면 먼저 찾은 것을 씁니다.
 *
 * @param addDirs - 설정의 CLAUDE_ADD_DIRS(빈칸으로 나눈 폴더).
 */
async function fetchSkills(addDirs: string): Promise<readonly Skill[]> {
  const roots: string[] = ["", ...addDirs.split(/\s+/).filter(Boolean).map((dir: string): string => `${dir.replace(/^\.\/|\/+$/g, "")}/`)];
  const lists: (readonly ContentEntry[])[] = await Promise.all(
    roots.map((root: string): Promise<readonly ContentEntry[]> => fetchFolder(`${root}.claude/skills`, null)),
  );
  const folders: ContentEntry[] = [];
  for (const entry of lists.flat()) {
    if (entry.type === "dir" && !folders.some((found: ContentEntry): boolean => found.name === entry.name)) {
      folders.push(entry);
    }
  }
  const files: (TextFile | null)[] = await Promise.all(
    folders.map((entry: ContentEntry): Promise<TextFile | null> => fetchTextFile(`${entry.path}/SKILL.md`, null)),
  );
  return folders.map((entry: ContentEntry, index: number): Skill => ({
    name: entry.name,
    description: descriptionOf(files[index]?.text ?? ""),
  }));
}

/** .mcp.json 의 서버 하나입니다. stdio 는 command, http 는 url 을 씁니다. */
export interface McpServer {
  readonly type?: string;
  readonly command?: string;
  readonly args?: readonly string[];
  readonly url?: string;
}

export type McpServers = Readonly<Record<string, McpServer>>;

async function fetchMcpServers(): Promise<McpServers> {
  const file: TextFile | null = await fetchTextFile(MCP_PATH, null);
  return file === null ? {} : (JSON.parse(file.text).mcpServers ?? {});
}

/** 다른 키(있다면)는 두고 mcpServers 만 바꿔 씁니다. */
export async function saveMcpServers(servers: McpServers): Promise<void> {
  const file: TextFile | null = await fetchTextFile(MCP_PATH, null);
  const saved: Record<string, unknown> = file === null ? {} : JSON.parse(file.text);
  await saveTextFile({
    path: MCP_PATH,
    text: `${JSON.stringify({ ...saved, mcpServers: servers }, null, 2)}\n`,
    sha: file === null ? null : file.sha,
    message: "chore:대시보드에서 MCP 서버 변경",
    branch: null,
  });
}

/** 구성 묶음 — 엔진 설정과 MCP 설정을 파일 하나로 옮깁니다. 없는 파일은 null 입니다. */
export interface Bundle {
  readonly repository: string;
  readonly files: Readonly<Record<string, string | null>>;
}

export async function exportBundle(): Promise<Bundle> {
  const files: (TextFile | null)[] = await Promise.all(BUNDLE_PATHS.map((path: string): Promise<TextFile | null> => fetchTextFile(path, null)));
  return {
    repository: REPOSITORY,
    files: Object.fromEntries(BUNDLE_PATHS.map((path: string, index: number): [string, string | null] => [path, files[index]?.text ?? null])),
  };
}

/** 묶음에 든 파일만 덮어씁니다. 묶음 밖의 경로는 받지 않습니다. 지금 내용과 같은 파일은 건너뛰고, 실제로 커밋한 경로만 돌려줍니다. */
export async function importBundle(bundle: Bundle): Promise<readonly string[]> {
  const written: string[] = [];
  for (const path of BUNDLE_PATHS) {
    const text: string | null | undefined = bundle.files[path];
    if (text === null || text === undefined) {
      continue;
    }
    const file: TextFile | null = await fetchTextFile(path, null);
    if (file?.text === text) {
      continue;
    }
    await saveTextFile({
      path: path,
      text: text,
      sha: file === null ? null : file.sha,
      message: `chore:구성 묶음에서 ${path} 가져오기`,
      branch: null,
    });
    written.push(path);
  }
  return written;
}

/** 설치 점검 조회의 옵션입니다. 여러 feature 의 조회 hook 이 이 옵션 하나를 써서 캐시를 함께 써요. */
export function installCheckOptions() {
  return queryOptions({ queryKey: setupQueryKeys.install, queryFn: fetchInstallCheck });
}

/** .claude/agents 의 역할 이름 조회의 옵션입니다. */
export function agentsOptions() {
  return queryOptions({ queryKey: setupQueryKeys.agents, queryFn: fetchAgents });
}

/** 로컬 스킬 조회의 옵션입니다. 설정을 읽기 전(addDirs 가 undefined)에는 기다립니다. */
export function localSkillsOptions(addDirs: string | undefined) {
  return queryOptions({
    queryKey: setupQueryKeys.skills(addDirs ?? ""),
    queryFn: (): Promise<readonly Skill[]> => fetchSkills(addDirs ?? ""),
    enabled: addDirs !== undefined,
  });
}

/** .mcp.json 의 서버 목록 조회의 옵션입니다. */
export function mcpServersOptions() {
  return queryOptions({ queryKey: setupQueryKeys.mcp, queryFn: fetchMcpServers });
}

/**
 * 토큰으로 GitHub 에 닿아 보는 조회의 옵션입니다. 화면을 열 때 한 번 확인하고, 그 뒤에는 「다시 확인」(refetch)을 누를 때만 확인해요.
 * 화면을 떠나면 결과를 버려서, 다시 열면 옛 결과 없이 처음부터 확인합니다.
 */
export function githubTestOptions() {
  return queryOptions({
    queryKey: setupQueryKeys.githubTest,
    queryFn: testGitHub,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
