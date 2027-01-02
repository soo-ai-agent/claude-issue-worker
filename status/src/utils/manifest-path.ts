const MANIFEST_PATHS: string[] = ["package.json", "pyproject.toml"];

export function findManifestPath(paths: readonly string[]): string | null {
  return MANIFEST_PATHS.find((path: string): boolean => paths.includes(path)) ?? null;
}
