export function checkBundle(bundle: unknown): string | null {
  if (!isObject(bundle) || !isObject(bundle.files)) {
    return "구성 묶음 파일이 아니에요.";
  }
  const mcpText = bundle.files[".mcp.json"];
  if (typeof mcpText !== "string") {
    return null;
  }
  try {
    const { mcpServers } = JSON.parse(mcpText);
    return isObject(mcpServers) ? null : "묶음의 .mcp.json 에 mcpServers 가 없어요.";
  } catch {
    return "묶음의 .mcp.json 이 JSON 이 아니에요.";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
