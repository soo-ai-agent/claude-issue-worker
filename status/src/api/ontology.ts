import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { fetchTextFile, type TextFile } from "@/api/contents";
import { fetchRepository } from "@/api/repository";
import { fetchSkillText } from "@/api/shared-skills";
import type { ProjectSignals } from "@/features/skills/types/ontology";
import type { Repository } from "@/types/github";

// 스킬 저장소 이름 아래에 두어, 스킬을 바꾼 뒤 sharedSkillsQueryKeys.all 로 함께 다시 읽는다
export const ontologyQueryKeys = {
  ontology: (repo: string, ref: string) => ["shared-skills", repo, "ontology", ref] as const,
};

const BUILD_FILES: readonly string[] = ["build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts", "pom.xml"];
// ponytail: 파일마다 요청이 하나씩 가므로 package.json 과 빌드 파일은 얕은 경로부터 몇 개만 읽는다. 큰 모노레포는 깊은 모듈을 놓칠 수 있다
const FILE_LIMIT: number = 10;

interface TreeEntry {
  readonly path: string;
  readonly type: string;
}

/** 스킬 저장소 맨 위의 vocabulary.yml 글입니다. 없으면 null 이에요. */
export async function fetchVocabulary(repo: string, ref: string): Promise<string | null> {
  const file: TextFile | null = await fetchSkillText(repo, ref, "vocabulary.yml");
  return file === null ? null : file.text;
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

// 얕은 경로부터 limit 개. node_modules 같은 내려받은 폴더는 뺀다
function pickFiles(paths: readonly string[], names: readonly string[]): string[] {
  return paths
    .filter((path: string) => names.includes(baseName(path)) && !path.split("/").includes("node_modules"))
    .sort((a: string, b: string) => a.split("/").length - b.split("/").length || a.localeCompare(b))
    .slice(0, FILE_LIMIT);
}

function dependencyNamesOf(text: string): string[] {
  try {
    const manifest: { dependencies?: unknown; devDependencies?: unknown } = JSON.parse(text);
    return [manifest.dependencies, manifest.devDependencies].flatMap((deps: unknown) => (
      typeof deps === "object" && deps !== null ? Object.keys(deps) : []
    ));
  } catch {
    return [];
  }
}

/** 대시보드가 보는 작업 저장소의 기본 브랜치에서 용어를 알아볼 근거를 읽습니다. */
export async function fetchProjectSignals(): Promise<ProjectSignals> {
  const repository: Repository = await fetchRepository();
  const branch: string = repository.default_branch;
  let paths: string[];
  try {
    // ponytail: 트리가 아주 크면 GitHub 이 잘라서(truncated) 주는데, 그 안에서만 본다
    const tree: { tree: TreeEntry[] } = await api.get(`/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    paths = tree.tree.filter((entry: TreeEntry) => entry.type === "blob").map((entry: TreeEntry) => entry.path);
  } catch (error) {
    // 커밋이 없는 저장소는 404 나 409 로 답한다
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return { paths: [], dependencies: [], buildText: "" };
    }
    throw error;
  }
  const read = (path: string): Promise<string> => fetchTextFile(path, branch).then((file: TextFile | null) => file?.text ?? "");
  const [manifests, builds] = await Promise.all([
    Promise.all(pickFiles(paths, ["package.json"]).map(read)),
    Promise.all(pickFiles(paths, BUILD_FILES).map(read)),
  ]);
  return {
    paths: paths,
    dependencies: [...new Set(manifests.flatMap(dependencyNamesOf))],
    buildText: builds.join("\n"),
  };
}
