import { BUNDLE_PATHS } from "@/lib/github/setup";

const NOT_BUNDLE: string = "가져올 설정이 없는 파일이에요. 「설정 내려받기」로 받은 파일을 골라 주세요.";

export function checkBundle(bundle: unknown): string | null {
  if (!isObject(bundle) || typeof bundle.repository !== "string" || !isObject(bundle.files)) {
    return NOT_BUNDLE;
  }
  const { files }: Record<string, unknown> = bundle;
  const texts: {}[] = BUNDLE_PATHS.map((path: string): {} | null => files[path] ?? null).filter((text: {} | null): text is {} => text !== null);
  if (texts.length === 0 || texts.some((text: {}): boolean => typeof text !== "string")) {
    return NOT_BUNDLE;
  }
  const mcpText: unknown = files[".mcp.json"];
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
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
