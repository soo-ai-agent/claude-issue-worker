import type { McpServer, McpServers } from "@/lib/github/setup";

// 이름이 mcp__<이름> 꼴의 도구 이름이 되어 이 글자들만 쓸 수 있다
const NAME_PATTERN: RegExp = /^[A-Za-z0-9_-]+$/;

export interface McpServerRow {
  readonly name: string;
  readonly where: string;
}

function whereOf(server: McpServer): string {
  if (server.url !== undefined) {
    return server.url;
  }
  return [server.command ?? "", ...(server.args ?? [])].join(" ");
}

export function mcpServerRowsOf(servers: McpServers): McpServerRow[] {
  return Object.entries(servers).map(([name, server]: [string, McpServer]): McpServerRow => ({ name: name, where: whereOf(server) }));
}

export function checkMcpServerName(name: string, servers: McpServers): string | null {
  if (!NAME_PATTERN.test(name)) {
    return "이름은 영문, 숫자, -, _ 로 지어 주세요.";
  }
  return servers[name] === undefined ? null : "이미 있는 이름이에요. 바꾸려면 먼저 빼 주세요.";
}

export function withMcpServer(servers: McpServers, name: string, where: string): McpServers {
  const trimmed: string = where.trim();
  if (/^https?:\/\//.test(trimmed)) {
    return { ...servers, [name]: { type: "http", url: trimmed } };
  }
  const words: string[] = trimmed.split(/\s+/);
  return { ...servers, [name]: { command: words[0], args: words.slice(1) } };
}

export function withoutMcpServer(servers: McpServers, name: string): McpServers {
  return Object.fromEntries(Object.entries(servers).filter(([found]: [string, McpServer]): boolean => found !== name));
}
