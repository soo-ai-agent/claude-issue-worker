import { describe, expect, it } from "vitest";

import { checkMcpServerName, mcpServerRowsOf, withMcpServer, withoutMcpServer } from "./mcp-server";

describe("mcp-server", () => {
  it("주소면 http 서버로, 아니면 명령과 인자로 더한다", () => {
    expect(withMcpServer({}, "docs", " https://a.dev/mcp ")).toEqual({ docs: { type: "http", url: "https://a.dev/mcp" } });
    expect(withMcpServer({}, "files", "npx -y  server .")).toEqual({ files: { command: "npx", args: ["-y", "server", "."] } });
  });

  it("표에는 주소나 명령을 한 줄로 적고, 뺀 서버는 없다", () => {
    const servers: ReturnType<typeof withMcpServer> = withMcpServer({ docs: { url: "https://a.dev" } }, "files", "npx server");
    expect(mcpServerRowsOf(servers)).toEqual([{ name: "docs", where: "https://a.dev" }, { name: "files", where: "npx server" }]);
    expect(mcpServerRowsOf(withoutMcpServer(servers, "docs"))).toEqual([{ name: "files", where: "npx server" }]);
  });

  it("이름은 정한 글자만 받고 겹치면 막는다", () => {
    expect(checkMcpServerName("한글", {})).toContain("영문");
    expect(checkMcpServerName("docs", { docs: {} })).toContain("이미 있는");
    expect(checkMcpServerName("docs", {})).toBeNull();
  });
});
