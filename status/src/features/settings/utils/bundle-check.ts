// 내려받은 설정 파일이 맞는지 본다. 아니면 까닭을, 맞으면 null 을 돌려준다.
// 사람이 고른 파일이라 안에 무엇이 들었는지 모른다
export function checkBundle(bundle: unknown): string | null {
  if (!isObject(bundle) || !isObject(bundle.files)) {
    return "구성 묶음 파일이 아니에요.";
  }
  const mcpText = bundle.files[".mcp.json"];
  if (typeof mcpText !== "string") {
    return null;
  }
  try {
    // JSON 이 아니거나 빈 값(null)이면 이 줄에서 오류가 난다
    const { mcpServers } = JSON.parse(mcpText);
    return isObject(mcpServers) ? null : "묶음의 .mcp.json 에 mcpServers 가 없어요.";
  } catch {
    return "묶음의 .mcp.json 이 JSON 이 아니에요.";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
