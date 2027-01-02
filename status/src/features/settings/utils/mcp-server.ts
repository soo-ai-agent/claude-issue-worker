import type { McpServer, McpServers } from "@/lib/github/setup";

// 이름이 mcp__<이름> 꼴의 도구 이름이 되어 이 글자들만 쓸 수 있다. 맞는 글의 보기: my-server_1
const SERVER_NAME: RegExp = /^[A-Za-z0-9_-]+$/;
// 맞는 글의 보기: https://example.com/mcp
const WEB_ADDRESS: RegExp = /^https?:\/\//;
const SPACES: RegExp = /\s+/;

export interface McpServerRow {
  name: string;
  where: string;
}

export function makeMcpServerRows(servers: McpServers): McpServerRow[] {
  return Object.entries(servers).map(
    ([name, server]: [string, McpServer]): McpServerRow => ({
      name,
      where: getCommandOrUrl(server),
    }),
  );
}

function getCommandOrUrl(server: McpServer): string {
  if (server.url !== undefined) {
    return server.url;
  }
  const command: string = server.command ?? "";
  const args: string[] = server.args ?? [];
  return [command, ...args].join(" ");
}

export function checkMcpServerName(name: string, servers: McpServers): string {
  if (!SERVER_NAME.test(name)) {
    return "이름은 영문, 숫자, -, _ 로 지어 주세요.";
  }
  if (Object.hasOwn(servers, name)) {
    return "이미 있는 이름이에요. 바꾸려면 먼저 빼 주세요.";
  }
  return "";
}

export function addMcpServer(servers: McpServers, name: string, commandOrUrl: string): McpServers {
  const text: string = commandOrUrl.trim();
  if (WEB_ADDRESS.test(text)) {
    return { ...servers, [name]: { type: "http", url: text } };
  }
  const [command, ...args]: string[] = text.split(SPACES);
  return { ...servers, [name]: { command, args } };
}

export function removeMcpServer(servers: McpServers, name: string): McpServers {
  const rest: McpServers = { ...servers };
  delete rest[name];
  return rest;
}
