/** 더 읽을 파일 하나를 고릅니다. 요청을 한 번만 쓰려고 package.json 이 있으면 그것만 읽어요. */
export function manifestPathOf(paths: readonly string[]): string | null {
  if (paths.includes("package.json")) {
    return "package.json";
  }
  return paths.includes("pyproject.toml") ? "pyproject.toml" : null;
}
