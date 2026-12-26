import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { fetchTextFile, type TextFile } from "@/lib/github/contents";
import { fetchRepository } from "@/lib/github/repository";
import { fetchSkillText, isEmptyRepositoryError } from "@/features/skills/api/shared-skills";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
import type { Repository } from "@/types/github/repository";

const ontologyQueryKeys = {
  ontology: (repo: string, ref: string) => ["shared-skills", repo, "ontology", ref] as const,
};

const BUILD_FILES: readonly string[] = ["build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts", "pom.xml"];
// ponytail: 파일마다 요청이 하나씩 가서 몇 개만 읽으므로, 큰 모노레포의 깊은 모듈은 놓칠 수 있다
const FILE_LIMIT: number = 10;

interface TreeEntry {
  readonly path: string;
  readonly type: string;
}

async function fetchVocabulary(repo: string, ref: string): Promise<string | null> {
  const file: TextFile | null = await fetchSkillText(repo, ref, "vocabulary.yml");
  return file?.text ?? null;
}

function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function countPathParts(path: string): number {
  return path.split("/").length;
}

function pickShallowFiles(paths: readonly string[], names: readonly string[]): string[] {
  return paths
    .filter((path: string): boolean => names.includes(getFileName(path)) && !path.split("/").includes("node_modules"))
    .sort((left: string, right: string): number => countPathParts(left) - countPathParts(right) || left.localeCompare(right))
    .slice(0, FILE_LIMIT);
}

function readDependencyNames(text: string): string[] {
  try {
    const manifest: { dependencies?: unknown; devDependencies?: unknown } = JSON.parse(text);
    return [manifest.dependencies, manifest.devDependencies].flatMap((deps: unknown): string[] => (
      typeof deps === "object" && deps !== null ? Object.keys(deps) : []
    ));
  } catch {
    return [];
  }
}

async function fetchFilePaths(branch: string): Promise<string[]> {
  try {
    // ponytail: 트리가 아주 크면 GitHub 이 잘라서(truncated) 주므로 잘린 파일은 보지 못한다
    const tree: { tree: TreeEntry[] } = await api.get(`/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    return tree.tree.filter((entry: TreeEntry): boolean => entry.type === "blob").map((entry: TreeEntry): string => entry.path);
  } catch (error) {
    if (isEmptyRepositoryError(error)) {
      return [];
    }
    throw error;
  }
}

function fetchFileTexts(paths: readonly string[], branch: string): Promise<string[]> {
  return Promise.all(paths.map(async (path: string): Promise<string> => {
    const file: TextFile | null = await fetchTextFile(path, branch);
    return file?.text ?? "";
  }));
}

async function fetchProjectSignals(): Promise<ProjectSignals> {
  const repository: Repository = await fetchRepository();
  const branch: string = repository.default_branch;
  const paths: string[] = await fetchFilePaths(branch);
  const [manifestTexts, buildTexts]: string[][] = await Promise.all([
    fetchFileTexts(pickShallowFiles(paths, ["package.json"]), branch),
    fetchFileTexts(pickShallowFiles(paths, BUILD_FILES), branch),
  ]);
  return {
    paths: paths,
    dependencies: [...new Set(manifestTexts.flatMap(readDependencyNames))],
    buildText: buildTexts.join("\n"),
  };
}

export function ontologyInputsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ontologyQueryKeys.ontology(repo, ref),
    queryFn: async (): Promise<OntologyInputs> => {
      const [vocabularyText, signals]: [string | null, ProjectSignals] = await Promise.all([fetchVocabulary(repo, ref), fetchProjectSignals()]);
      return { vocabularyText: vocabularyText, signals: signals };
    },
    enabled: repo !== "" && ref !== "",
  });
}
