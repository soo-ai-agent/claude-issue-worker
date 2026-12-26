import type { McpServer, McpServers } from "@/lib/github/setup";

// mcp__<이름> 으로 도구 이름이 되므로 영문, 숫자, -, _ 만 쓴다
const NAME_PATTERN: RegExp = /^[A-Za-z0-9_-]+$/;

/** 표에서 서버 하나를 보여 주는 줄입니다. where 는 실행 명령이나 주소예요. */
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

/** 등록된 서버를 파일에 적힌 순서대로 표의 줄로 바꿉니다. */
export function mcpServerRowsOf(servers: McpServers): McpServerRow[] {
  return Object.entries(servers).map(([name, server]: [string, McpServer]): McpServerRow => ({ name: name, where: whereOf(server) }));
}

/**
 * 새 서버의 이름을 검사합니다.
 *
 * @returns 잘못됐으면 고칠 말, 맞으면 null.
 */
export function checkMcpServerName(name: string, servers: McpServers): string | null {
  if (!NAME_PATTERN.test(name)) {
    return "이름은 영문, 숫자, -, _ 로 지어 주세요.";
  }
  return servers[name] === undefined ? null : "이미 있는 이름이에요. 바꾸려면 먼저 빼 주세요.";
}

/** 서버를 더한 목록입니다. where 가 http(s):// 로 시작하면 주소, 아니면 빈칸으로 나눈 실행 명령으로 봅니다. */
export function withMcpServer(servers: McpServers, name: string, where: string): McpServers {
  const trimmed: string = where.trim();
  if (/^https?:\/\//.test(trimmed)) {
    return { ...servers, [name]: { type: "http", url: trimmed } };
  }
  const words: string[] = trimmed.split(/\s+/);
  return { ...servers, [name]: { command: words[0], args: words.slice(1) } };
}

/** 서버 하나를 뺀 목록입니다. */
export function withoutMcpServer(servers: McpServers, name: string): McpServers {
  return Object.fromEntries(Object.entries(servers).filter(([found]: [string, McpServer]): boolean => found !== name));
}
