import { expect, test } from "vitest";

import { checkBundle } from "./bundle-check";

test("깨진 .mcp.json 이 든 묶음은 받지 않는다", (): void => {
  expect(checkMcpText('{"mcpServers": {}}')).toBe("");
  expect(checkMcpText("{")).toContain("JSON");
  expect(checkMcpText("null")).toContain("JSON");
  expect(checkMcpText("{}")).toContain("mcpServers");
});

function checkMcpText(text: string): string {
  return checkBundle({ repository: "o/r", files: { ".mcp.json": text } });
}

test("설정이 하나도 없거나 모양이 다른 파일은 받지 않는다", (): void => {
  const repository: string = "o/r";
  const files = { ".github/claude.yml": "A: 1", ".mcp.json": null };
  expect(checkBundle({ repository, files })).toBe("");
  expect(checkBundle({ files })).not.toBe("");
  expect(checkBundle({ repository, files: ["dist"] })).not.toBe("");
  expect(checkBundle({ repository, files: { ".mcp.json": null } })).not.toBe("");
  expect(checkBundle({ repository, files: { ...files, ".github/claude.yml": 1 } })).not.toBe("");
});
