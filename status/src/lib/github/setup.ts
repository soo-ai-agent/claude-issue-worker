import { queryOptions } from "@tanstack/react-query";

import { getOrNull } from "@/lib/api-error";
import { GITHUB_API, api } from "@/lib/api-client";
import { getFolderEntries, getTextFile, saveTextFile } from "@/lib/github/contents";
import { SETTINGS_FILE_PATH } from "@/lib/github/settings";
import { REPOSITORY } from "@/config/dashboard";
import type { ContentEntry, Repository, Workflow } from "@/types/github";

const MCP_PATH = ".mcp.json";
const BUNDLE_PATHS = [SETTINGS_FILE_PATH, MCP_PATH];

const setupQueryKeys = {
  install: ["install-check"] as const,
  agents: ["agents"] as const,
  skills: (addDirs: string) => ["skills", addDirs] as const,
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
  return secrets.secrets.some((secret) => secret.name === "CLAUDE_CODE_OAUTH_TOKEN");
}

async function getInstallCheck(): Promise<InstallCheck> {
  const workflowsRequest = api.get<{ workflows: Workflow[] }>("/actions/workflows?per_page=100");
  const settingsRequest = getTextFile(SETTINGS_FILE_PATH, null);
  const labelRequest = getOrNull(api.get<unknown>("/labels/claude"), [403, 404]);
  const secretsRequest = getOrNull(
    api.get<SecretList>("/actions/secrets?per_page=100"),
    [403, 404],
  );
  const secrets = await secretsRequest;
  return {
    workflows: (await workflowsRequest).workflows,
    hasSettings: (await settingsRequest) !== null,
    hasLabel: (await labelRequest) !== null,
    hasSecret: secrets === null ? null : hasClaudeToken(secrets),
  };
}

export interface GitHubTest {
  repository: Repository;
  remaining: number;
  limit: number;
}

async function getGitHubTest(): Promise<GitHubTest> {
  const repository = await api.get<Repository>("");
  const { rate } = await api.get<{ rate: { remaining: number; limit: number } }>(
    `${GITHUB_API}/rate_limit`,
  );
  return { repository, remaining: rate.remaining, limit: rate.limit };
}

async function getAgents(): Promise<string[]> {
  const entries = await getFolderEntries(".claude/agents", null);
  const files = entries.filter((entry) => entry.type === "file" && entry.name.endsWith(".md"));
  return files.map((file) => file.name.replace(/\.md$/, ""));
}

export interface Skill {
  name: string;
  description: string;
}

const DESCRIPTION_KEY = "description:";
// 예: description: >-
const BLOCK_MARK = /^[>|][+-]?$/;

export function getSkillDescription(text: string): string {
  if (!text.startsWith("---")) {
    return "";
  }
  const lines = text.split("\n---")[0].split("\n");
  const keyIndex = lines.findIndex((line) => line.startsWith(DESCRIPTION_KEY));
  if (keyIndex === -1) {
    return "";
  }
  const value = lines[keyIndex].slice(DESCRIPTION_KEY.length).trim();
  if (value === "" || BLOCK_MARK.test(value)) {
    return joinIndentedLines(lines.slice(keyIndex + 1));
  }
  // 예: "커밋 규칙" -> 커밋 규칙
  return value.replace(/^["']|["']$/g, "");
}

function joinIndentedLines(lines: string[]): string {
  const indentedLines: string[] = [];
  for (const line of lines) {
    if (!line.startsWith(" ")) {
      break;
    }
    indentedLines.push(line.trim());
  }
  return indentedLines.join(" ");
}

function getSkillRoots(addDirs: string): string[] {
  const roots = [".claude/skills"];
  for (const dir of addDirs.split(/\s+/)) {
    if (dir !== "") {
      // 예: ./apps/web/ -> apps/web
      const cleanDir = dir.replace(/^\.\/|\/+$/g, "");
      roots.push(`${cleanDir}/.claude/skills`);
    }
  }
  return roots;
}

async function getSkillFolders(addDirs: string): Promise<ContentEntry[]> {
  const lists = await Promise.all(
    getSkillRoots(addDirs).map((root) => getFolderEntries(root, null)),
  );
  const folders: ContentEntry[] = [];
  for (const entry of lists.flat()) {
    const isFound = folders.some((folder) => folder.name === entry.name);
    if (entry.type === "dir" && !isFound) {
      folders.push(entry);
    }
  }
  return folders;
}

async function getSkill(folder: ContentEntry): Promise<Skill> {
  const file = await getTextFile(`${folder.path}/SKILL.md`, null);
  return { name: folder.name, description: file === null ? "" : getSkillDescription(file.text) };
}

async function getSkills(addDirs: string): Promise<Skill[]> {
  const folders = await getSkillFolders(addDirs);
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
  const file = await getTextFile(MCP_PATH, null);
  if (file === null) {
    return {};
  }
  return JSON.parse(file.text).mcpServers ?? {};
}

export async function saveMcpServers(servers: McpServers) {
  const file = await getTextFile(MCP_PATH, null);
  const saved = file === null ? {} : JSON.parse(file.text);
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
  const savedFiles = await Promise.all(BUNDLE_PATHS.map((path) => getTextFile(path, null)));
  const files: Bundle["files"] = {};
  BUNDLE_PATHS.forEach((path, index) => {
    files[path] = savedFiles[index]?.text ?? null;
  });
  return { repository: REPOSITORY, files };
}

export async function saveBundle(bundle: Bundle): Promise<string[]> {
  const written: string[] = [];
  for (const path of BUNDLE_PATHS) {
    const text = bundle.files[path];
    if (text === null || text === undefined) {
      continue;
    }
    const file = await getTextFile(path, null);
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
    queryFn: () => getSkills(addDirs ?? ""),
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
