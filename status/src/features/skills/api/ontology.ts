import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api-client";
import { fetchTextFile } from "@/lib/github/contents";
import { fetchRepository } from "@/lib/github/repository";
import { fetchSkillText, isEmptyRepositoryError } from "@/features/skills/api/shared-skills";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import type { ProjectSignals } from "@/features/skills/types/project-signals";
const ontologyQueryKeys = {
  ontology: (repo: string, ref: string) => ["shared-skills", repo, "ontology", ref] as const,
};

const BUILD_FILES = [
  "build.gradle",
  "build.gradle.kts",
  "settings.gradle",
  "settings.gradle.kts",
  "pom.xml",
];
// ponytail: 파일마다 요청이 하나씩 가서 몇 개만 읽으므로, 큰 모노레포의 깊은 모듈은 놓칠 수 있다
const FILE_LIMIT = 10;

interface TreeEntry {
  path: string;
  type: string;
}

async function fetchVocabulary(repo: string, ref: string): Promise<string | null> {
  const file = await fetchSkillText(repo, ref, "vocabulary.yml");
  return file?.text ?? null;
}

function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function countPathParts(path: string): number {
  return path.split("/").length;
}

function pickShallowFiles(paths: string[], names: string[]): string[] {
  return paths
    .filter(
      (path) => names.includes(getFileName(path)) && !path.split("/").includes("node_modules"),
    )
    .sort(
      (left, right) => countPathParts(left) - countPathParts(right) || left.localeCompare(right),
    )
    .slice(0, FILE_LIMIT);
}

function readDependencyNames(text: string): string[] {
  try {
    const manifest: { dependencies?: unknown; devDependencies?: unknown } = JSON.parse(text);
    return [manifest.dependencies, manifest.devDependencies].flatMap((deps): string[] =>
      typeof deps === "object" && deps !== null ? Object.keys(deps) : [],
    );
  } catch {
    return [];
  }
}

async function fetchFilePaths(branch: string): Promise<string[]> {
  try {
    // ponytail: 트리가 아주 크면 GitHub 이 잘라서(truncated) 주므로 잘린 파일은 보지 못한다
    const tree = await api.get<{ tree: TreeEntry[] }>(
      `/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    );
    return tree.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path);
  } catch (error) {
    if (isEmptyRepositoryError(error)) {
      return [];
    }
    throw error;
  }
}

function fetchFileTexts(paths: string[], branch: string): Promise<string[]> {
  return Promise.all(
    paths.map(async (path) => {
      const file = await fetchTextFile(path, branch);
      return file?.text ?? "";
    }),
  );
}

async function fetchProjectSignals(): Promise<ProjectSignals> {
  const repository = await fetchRepository();
  const branch = repository.default_branch;
  const paths = await fetchFilePaths(branch);
  const [manifestTexts, buildTexts] = await Promise.all([
    fetchFileTexts(pickShallowFiles(paths, ["package.json"]), branch),
    fetchFileTexts(pickShallowFiles(paths, BUILD_FILES), branch),
  ]);
  return {
    paths,
    dependencies: [...new Set(manifestTexts.flatMap(readDependencyNames))],
    buildText: buildTexts.join("\n"),
  };
}

export function ontologyInputsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ontologyQueryKeys.ontology(repo, ref),
    queryFn: async (): Promise<OntologyInputs> => {
      const [vocabularyText, signals] = await Promise.all([
        fetchVocabulary(repo, ref),
        fetchProjectSignals(),
      ]);
      return { vocabularyText, signals };
    },
    enabled: repo !== "" && ref !== "",
  });
}
