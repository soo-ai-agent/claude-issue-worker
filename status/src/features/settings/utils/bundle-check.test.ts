import { expect, test } from "vitest";

import { checkBundle } from "./bundle-check";

test("깨진 .mcp.json 이 든 묶음은 받지 않는다", () => {
  expect(checkBundle({ files: { ".mcp.json": "{\"mcpServers\": {}}" } })).toBeNull();
  expect(checkBundle({ files: { ".mcp.json": "{" } })).not.toBeNull();
  expect(checkBundle({ files: { ".mcp.json": "null" } })).not.toBeNull();
});
