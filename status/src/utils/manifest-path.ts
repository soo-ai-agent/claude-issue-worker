export function findManifestPath(paths: string[]): string | null {
  if (paths.includes("package.json")) {
    return "package.json";
  }
  if (paths.includes("pyproject.toml")) {
    return "pyproject.toml";
  }
  return null;
}
