import { queryOptions } from "@tanstack/react-query";

import { getOrNull } from "@/lib/api-error";
import { GITHUB_API, api } from "@/lib/api-client";
import { getFolderEntries, getTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import { SETTINGS_FILE_PATH } from "@/lib/github/settings";
import { REPOSITORY } from "@/config/dashboard";
import { splitFrontmatter, type MarkdownParts } from "@/utils/frontmatter";
import type { ContentEntry } from "@/types/github/content-entry";
import type { Repository } from "@/types/github/repository";
import type { Workflow } from "@/types/github/workflow";

const MCP_PATH: string = ".mcp.json";
export const BUNDLE_PATHS: string[] = [SETTINGS_FILE_PATH, MCP_PATH];

const setupQueryKeys = {
  install: ["install-check"] as const,
  agents: ["agents"] as const,
  skills: (addDirs: string): readonly ["skills", string] => ["skills", addDirs] as const,
  mcp: ["mcp"] as const,
  githubTest: ["github-test"] as const,
};

export interface InstallCheck {
  workflows: Workflow[];
  hasSettings: boolean;
  hasLabel: boolean;
  // Secrets 를 볼 권한이 없으면 GitHub 이 있는지 알려 주지 않아 null 이다
  hasSecret: boolean | null;
}

interface SecretList {
  secrets: { name: string }[];
}

function hasClaudeToken(secrets: SecretList): boolean {
  return secrets.secrets.some((secret): boolean => secret.name === "CLAUDE_CODE_OAUTH_TOKEN");
}

async function getInstallCheck(): Promise<InstallCheck> {
  const [workflowList, settings, label, secrets] = await Promise.all([
    api.get<{ workflows: Workflow[] }>("/actions/workflows?per_page=100"),
    getTextFile(SETTINGS_FILE_PATH, null),
    getOrNull(api.get<unknown>("/labels/claude"), [403, 404]),
    getOrNull(api.get<SecretList>("/actions/secrets?per_page=100"), [403, 404]),
  ]);
  return {
    workflows: workflowList.workflows,
    hasSettings: settings !== null,
    hasLabel: label !== null,
    hasSecret: secrets === null ? null : hasClaudeToken(secrets),
  };
}

export interface GitHubTest {
  repository: Repository;
  remaining: number;
  limit: number;
}

async function getGitHubTest(): Promise<GitHubTest> {
  const repository: Repository = await getRepository();
  const { rate } = await api.get<{ rate: { remaining: number; limit: number } }>(`${GITHUB_API}/rate_limit`);
  return { repository, remaining: rate.remaining, limit: rate.limit };
}

async function getAgents(): Promise<string[]> {
  const entries: ContentEntry[] = await getFolderEntries(".claude/agents", null);
  const files: ContentEntry[] = entries.filter((entry: ContentEntry): boolean => entry.type === "file" && entry.name.endsWith(".md"));
  return files.map((file: ContentEntry): string => file.name.replace(/\.md$/, ""));
}

export interface Skill {
  name: string;
  description: string;
}

export function getSkillDescription(text: string): string {
  const { properties }: MarkdownParts = splitFrontmatter(text);
  const description: [string, string] | undefined = properties.find(([name]: [string, string]): boolean => name === "description");
  return description === undefined ? "" : description[1];
}

function getSkillRoots(addDirs: string): string[] {
  const roots: string[] = [".claude/skills"];
  for (const dir of addDirs.split(/\s+/)) {
    if (dir !== "") {
      // 예: ./apps/web/ -> apps/web
      const cleanDir: string = dir.replace(/^\.\/|\/+$/g, "");
      roots.push(`${cleanDir}/.claude/skills`);
    }
  }
  return roots;
}

async function getSkillFolders(addDirs: string): Promise<ContentEntry[]> {
  const lists: ContentEntry[][] = await Promise.all(getSkillRoots(addDirs).map((root: string): Promise<ContentEntry[]> => getFolderEntries(root, null)));
  const folders: ContentEntry[] = [];
  for (const entry of lists.flat()) {
    const isFound: boolean = folders.some((folder: ContentEntry): boolean => folder.name === entry.name);
    if (entry.type === "dir" && !isFound) {
      folders.push(entry);
    }
  }
  return folders;
}

async function getSkill(folder: ContentEntry): Promise<Skill> {
  const file: TextFile | null = await getTextFile(`${folder.path}/SKILL.md`, null);
  return { name: folder.name, description: file === null ? "" : getSkillDescription(file.text) };
}

async function getSkills(addDirs: string): Promise<Skill[]> {
  const folders: ContentEntry[] = await getSkillFolders(addDirs);
  return Promise.all(folders.map(getSkill));
}

export interface McpServer {
  type?: string;
  command?: string;
  args?: string[];
  url?: string;
}

export type McpServers = Record<string, McpServer>;

async function getMcpServers(): Promise<McpServers> {
  const file: TextFile | null = await getTextFile(MCP_PATH, null);
  if (file === null) {
    return {};
  }
  return JSON.parse(file.text).mcpServers ?? {};
}

// 저장 바로 앞에 다시 읽어야 그 사이 남이 더한 서버가 지워지지 않는다
export async function saveMcpServers(change: (servers: McpServers) => McpServers): Promise<void> {
  const file: TextFile | null = await getTextFile(MCP_PATH, null);
  const saved = file === null ? {} : JSON.parse(file.text);
  const servers: McpServers = change(saved.mcpServers ?? {});
  await saveTextFile({
    path: MCP_PATH,
    text: `${JSON.stringify({ ...saved, mcpServers: servers }, null, 2)}\n`,
    sha: file === null ? null : file.sha,
    message: "chore:대시보드에서 MCP 서버 변경",
    branch: null,
  });
}

export interface Bundle {
  repository: string;
  files: Record<string, string | null>;
}

export async function getBundle(): Promise<Bundle> {
  const savedFiles: (TextFile | null)[] = await Promise.all(BUNDLE_PATHS.map((path: string): Promise<TextFile | null> => getTextFile(path, null)));
  const files: Bundle["files"] = {};
  BUNDLE_PATHS.forEach((path: string, index: number): void => {
    files[path] = savedFiles[index]?.text ?? null;
  });
  return { repository: REPOSITORY, files };
}

export async function saveBundle(bundle: Bundle): Promise<string[]> {
  const written: string[] = [];
  for (const path of BUNDLE_PATHS) {
    const text: string | null = bundle.files[path];
    if (text === null || text === undefined) {
      continue;
    }
    const file: TextFile | null = await getTextFile(path, null);
    if (file?.text === text) {
      continue;
    }
    await saveTextFile({
      path,
      text,
      sha: file === null ? null : file.sha,
      message: `chore:구성 묶음에서 ${path} 가져오기`,
      branch: null,
    });
    written.push(path);
  }
  return written;
}

export function installCheckOptions() {
  return queryOptions({ queryKey: setupQueryKeys.install, queryFn: getInstallCheck });
}

export function agentsOptions() {
  return queryOptions({ queryKey: setupQueryKeys.agents, queryFn: getAgents });
}

export function localSkillsOptions(addDirs: string | undefined) {
  return queryOptions({
    queryKey: setupQueryKeys.skills(addDirs ?? ""),
    queryFn: (): Promise<Skill[]> => getSkills(addDirs ?? ""),
    enabled: addDirs !== undefined,
  });
}

export function mcpServersOptions() {
  return queryOptions({ queryKey: setupQueryKeys.mcp, queryFn: getMcpServers });
}

export function githubTestOptions() {
  return queryOptions({
    queryKey: setupQueryKeys.githubTest,
    queryFn: getGitHubTest,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
