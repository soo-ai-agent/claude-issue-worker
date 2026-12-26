import { queryOptions } from "@tanstack/react-query";

import { getOrNull } from "@/lib/api-error";
import { GITHUB_API, api } from "@/lib/api-client";
import { fetchFolder, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { SETTINGS_FILE_PATH } from "@/lib/github/settings";
import { REPOSITORY } from "@/config/dashboard";
import type { ContentEntry } from "@/types/github/content-entry";
import type { RateLimit } from "@/types/github/rate-limit";
import type { Repository } from "@/types/github/repository";
import type { SecretList } from "@/types/github/secret-list";
import type { Workflow } from "@/types/github/workflow";
import type { WorkflowList } from "@/types/github/workflow-list";

const MCP_PATH: string = ".mcp.json";
const BUNDLE_PATHS: readonly string[] = [SETTINGS_FILE_PATH, MCP_PATH];
const DESCRIPTION_KEY: string = "description:";
const BLOCK_MARK: RegExp = /^[>|][+-]?$/;

const setupQueryKeys = {
  install: ["install-check"] as const,
  agents: ["agents"] as const,
  skills: (addDirs: string) => ["skills", addDirs] as const,
  mcp: ["mcp"] as const,
  githubTest: ["github-test"] as const,
};

export interface InstallCheck {
  readonly workflows: readonly Workflow[];
  readonly hasSettings: boolean;
  readonly hasLabel: boolean;
  readonly hasSecret: boolean | null;
}

function hasClaudeToken(secrets: SecretList): boolean {
  return secrets.secrets.some((secret: { name: string }): boolean => secret.name === "CLAUDE_CODE_OAUTH_TOKEN");
}

async function fetchInstallCheck(): Promise<InstallCheck> {
  const workflowsRequest: Promise<WorkflowList> = api.get<WorkflowList>("/actions/workflows?per_page=100");
  const settingsRequest: Promise<TextFile | null> = fetchTextFile(SETTINGS_FILE_PATH, null);
  const labelRequest: Promise<unknown> = getOrNull(api.get<unknown>("/labels/claude"), [403, 404]);
  const secretsRequest: Promise<SecretList | null> = getOrNull(api.get<SecretList>("/actions/secrets?per_page=100"), [403, 404]);
  const secrets: SecretList | null = await secretsRequest;
  return {
    workflows: (await workflowsRequest).workflows,
    hasSettings: (await settingsRequest) !== null,
    hasLabel: (await labelRequest) !== null,
    hasSecret: secrets === null ? null : hasClaudeToken(secrets),
  };
}

export interface GitHubTest {
  readonly repository: Repository;
  readonly remaining: number;
  readonly limit: number;
}

async function fetchGitHubTest(): Promise<GitHubTest> {
  const repository: Repository = await api.get<Repository>("");
  const rate: RateLimit = await api.get<RateLimit>(`${GITHUB_API}/rate_limit`);
  return { repository: repository, remaining: rate.rate.remaining, limit: rate.rate.limit };
}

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

function joinIndentedLines(lines: readonly string[]): string {
  const endIndex: number = lines.findIndex((line: string): boolean => !line.startsWith(" "));
  const indentedLines: readonly string[] = endIndex === -1 ? lines : lines.slice(0, endIndex);
  return indentedLines.map((line: string): string => line.trim()).join(" ");
}

export function getSkillDescription(text: string): string {
  const head: string = text.startsWith("---") ? text.split("\n---")[0] : "";
  const lines: string[] = head.split("\n");
  const keyIndex: number = lines.findIndex((line: string): boolean => line.startsWith(DESCRIPTION_KEY));
  if (keyIndex === -1) {
    return "";
  }
  const value: string = lines[keyIndex].slice(DESCRIPTION_KEY.length).trim();
  if (value === "" || BLOCK_MARK.test(value)) {
    return joinIndentedLines(lines.slice(keyIndex + 1));
  }
  return value.replace(/^["']|["']$/g, "");
}

function getSkillRoots(addDirs: string): string[] {
  const dirs: string[] = addDirs.split(/\s+/).filter(Boolean);
  const cleanDirs: string[] = dirs.map((dir: string): string => dir.replace(/^\.\/|\/+$/g, ""));
  return [".claude/skills", ...cleanDirs.map((dir: string): string => `${dir}/.claude/skills`)];
}

async function fetchSkillFolders(addDirs: string): Promise<ContentEntry[]> {
  const lists: (readonly ContentEntry[])[] = await Promise.all(
    getSkillRoots(addDirs).map((root: string): Promise<readonly ContentEntry[]> => fetchFolder(root, null)),
  );
  const folders: ContentEntry[] = [];
  for (const entry of lists.flat()) {
    if (entry.type === "dir" && !folders.some((folder: ContentEntry): boolean => folder.name === entry.name)) {
      folders.push(entry);
    }
  }
  return folders;
}

async function fetchSkill(folder: ContentEntry): Promise<Skill> {
  const file: TextFile | null = await fetchTextFile(`${folder.path}/SKILL.md`, null);
  return { name: folder.name, description: file === null ? "" : getSkillDescription(file.text) };
}

async function fetchSkills(addDirs: string): Promise<readonly Skill[]> {
  const folders: ContentEntry[] = await fetchSkillFolders(addDirs);
  return Promise.all(folders.map(fetchSkill));
}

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

export function installCheckOptions() {
  return queryOptions({ queryKey: setupQueryKeys.install, queryFn: fetchInstallCheck });
}

export function agentsOptions() {
  return queryOptions({ queryKey: setupQueryKeys.agents, queryFn: fetchAgents });
}

export function localSkillsOptions(addDirs: string | undefined) {
  return queryOptions({
    queryKey: setupQueryKeys.skills(addDirs ?? ""),
    queryFn: (): Promise<readonly Skill[]> => fetchSkills(addDirs ?? ""),
    enabled: addDirs !== undefined,
  });
}

export function mcpServersOptions() {
  return queryOptions({ queryKey: setupQueryKeys.mcp, queryFn: fetchMcpServers });
}

export function githubTestOptions() {
  return queryOptions({
    queryKey: setupQueryKeys.githubTest,
    queryFn: fetchGitHubTest,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
