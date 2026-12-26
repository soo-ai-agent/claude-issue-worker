export function findManifestPath(paths: readonly string[]): string | null {
  if (paths.includes("package.json")) {
    return "package.json";
  }
  return paths.includes("pyproject.toml") ? "pyproject.toml" : null;
}
