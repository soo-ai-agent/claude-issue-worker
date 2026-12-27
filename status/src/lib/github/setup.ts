// 설정 화면이 쓰는 것. 설치 확인, 스킬과 에이전트 목록, MCP 서버, 설정 묶음 주고받기
import { queryOptions } from "@tanstack/react-query";

import { getOrNull } from "@/lib/api-error";
import { GITHUB_API, api } from "@/lib/api-client";
import { fetchFolder, fetchTextFile, saveTextFile } from "@/lib/github/contents";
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
  // 비밀값 목록을 볼 권한이 없으면 null
  hasSecret: boolean | null;
}

interface SecretList {
  secrets: { name: string }[];
}

function hasClaudeToken(secrets: SecretList): boolean {
  return secrets.secrets.some((secret) => secret.name === "CLAUDE_CODE_OAUTH_TOKEN");
}

async function fetchInstallCheck(): Promise<InstallCheck> {
  const workflowsRequest = api.get<{ workflows: Workflow[] }>("/actions/workflows?per_page=100");
  const settingsRequest = fetchTextFile(SETTINGS_FILE_PATH, null);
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

async function fetchGitHubTest(): Promise<GitHubTest> {
  const repository = await api.get<Repository>("");
  const { rate } = await api.get<{ rate: { remaining: number; limit: number } }>(
    `${GITHUB_API}/rate_limit`,
  );
  return { repository, remaining: rate.remaining, limit: rate.limit };
}

async function fetchAgents(): Promise<string[]> {
  const entries = await fetchFolder(".claude/agents", null);
  const files = entries.filter((entry) => entry.type === "file" && entry.name.endsWith(".md"));
  return files.map((file) => file.name.replace(/\.md$/, ""));
}

export interface Skill {
  name: string;
  description: string;
}

const DESCRIPTION_KEY = "description:";
// 값을 다음 줄부터 적는다는 표시. 예: description: >-
const BLOCK_MARK = /^[>|][+-]?$/;

// SKILL.md 맨 앞의 --- 사이에 적은 description 값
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
  // 앞뒤 따옴표를 뗀다
  return value.replace(/^["']|["']$/g, "");
}

// 들여 쓴 줄이 끝날 때까지 이어 붙인다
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

// 설정에 빈칸으로 나눠 적은 폴더마다 스킬 폴더가 하나씩 더 있다. 예: "./apps/web/ packages"
function getSkillRoots(addDirs: string): string[] {
  const roots = [".claude/skills"];
  for (const dir of addDirs.split(/\s+/)) {
    if (dir !== "") {
      // 앞의 ./ 와 뒤의 / 를 뗀다. 예: "./apps/web/" -> "apps/web"
      const cleanDir = dir.replace(/^\.\/|\/+$/g, "");
      roots.push(`${cleanDir}/.claude/skills`);
    }
  }
  return roots;
}

async function fetchSkillFolders(addDirs: string): Promise<ContentEntry[]> {
  const lists = await Promise.all(getSkillRoots(addDirs).map((root) => fetchFolder(root, null)));
  const folders: ContentEntry[] = [];
  for (const entry of lists.flat()) {
    // 이름이 같은 스킬이 여럿이면 먼저 찾은 것만 남긴다
    const isFound = folders.some((folder) => folder.name === entry.name);
    if (entry.type === "dir" && !isFound) {
      folders.push(entry);
    }
  }
  return folders;
}

async function fetchSkill(folder: ContentEntry): Promise<Skill> {
  const file = await fetchTextFile(`${folder.path}/SKILL.md`, null);
  return { name: folder.name, description: file === null ? "" : getSkillDescription(file.text) };
}

async function fetchSkills(addDirs: string): Promise<Skill[]> {
  const folders = await fetchSkillFolders(addDirs);
  return Promise.all(folders.map(fetchSkill));
}

export interface McpServer {
  type?: string;
  command?: string;
  args?: string[];
  url?: string;
}

export type McpServers = Record<string, McpServer>;

async function fetchMcpServers(): Promise<McpServers> {
  const file = await fetchTextFile(MCP_PATH, null);
  if (file === null) {
    return {};
  }
  return JSON.parse(file.text).mcpServers ?? {};
}

export async function saveMcpServers(servers: McpServers) {
  const file = await fetchTextFile(MCP_PATH, null);
  // 서버 말고 파일에 적힌 다른 값은 그대로 둔다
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
  // 파일 경로 -> 내용. 저장소에 없는 파일은 null
  files: Record<string, string | null>;
}

export async function exportBundle(): Promise<Bundle> {
  const savedFiles = await Promise.all(BUNDLE_PATHS.map((path) => fetchTextFile(path, null)));
  const files: Bundle["files"] = {};
  BUNDLE_PATHS.forEach((path, index) => {
    files[path] = savedFiles[index]?.text ?? null;
  });
  return { repository: REPOSITORY, files };
}

// 내용이 달라 새로 쓴 파일의 경로를 돌려준다
export async function importBundle(bundle: Bundle): Promise<string[]> {
  const written: string[] = [];
  for (const path of BUNDLE_PATHS) {
    const text = bundle.files[path];
    if (text === null || text === undefined) {
      continue;
    }
    const file = await fetchTextFile(path, null);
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
  return queryOptions({ queryKey: setupQueryKeys.install, queryFn: fetchInstallCheck });
}

export function agentsOptions() {
  return queryOptions({ queryKey: setupQueryKeys.agents, queryFn: fetchAgents });
}

export function localSkillsOptions(addDirs: string | undefined) {
  return queryOptions({
    queryKey: setupQueryKeys.skills(addDirs ?? ""),
    queryFn: () => fetchSkills(addDirs ?? ""),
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
