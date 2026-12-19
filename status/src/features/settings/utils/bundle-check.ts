/**
 * 가져올 구성 묶음이 올려도 되는 모양인지 봅니다. .mcp.json 이 깨져 있으면 커밋하지 않습니다.
 *
 * @param bundle - 파일에서 읽은 JSON.
 * @returns 문제가 있으면 보여 줄 말, 없으면 null.
 */
export function checkBundle(bundle: unknown): string | null {
  const files: unknown = typeof bundle === "object" && bundle !== null ? (bundle as { files?: unknown }).files : null;
  if (typeof files !== "object" || files === null) {
    return "구성 묶음 파일이 아니에요.";
  }
  const mcp: unknown = (files as Record<string, unknown>)[".mcp.json"];
  if (typeof mcp !== "string") {
    return null;
  }
  try {
    const servers: unknown = (JSON.parse(mcp) as { mcpServers?: unknown }).mcpServers;
    return typeof servers === "object" && servers !== null ? null : "묶음의 .mcp.json 에 mcpServers 가 없어요.";
  } catch {
    return "묶음의 .mcp.json 이 JSON 이 아니에요.";
  }
}
