// 저장소가 어떤 언어의 프로젝트인지 알려 주는 파일
export function findManifestPath(paths: string[]): string | null {
  if (paths.includes("package.json")) {
    return "package.json";
  }
  if (paths.includes("pyproject.toml")) {
    return "pyproject.toml";
  }
  return null;
}
