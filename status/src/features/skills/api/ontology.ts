import { queryOptions } from "@tanstack/react-query";

import { fetchTextFile } from "@/lib/github/contents";
import { fetchRepository } from "@/lib/github/repository";
import { fetchSkillText, fetchTreeFiles } from "@/features/skills/api/shared-skills";
import { getFileName } from "@/features/skills/utils/ontology";
import type { OntologyInputs, ProjectSignals } from "@/features/skills/types";

const BUILD_FILES = [
  "build.gradle",
  "build.gradle.kts",
  "settings.gradle",
  "settings.gradle.kts",
  "pom.xml",
];
// ponytail: 파일마다 요청이 하나씩 가서 몇 개만 읽으므로, 큰 모노레포의 깊은 모듈은 놓칠 수 있다
const FILE_LIMIT = 10;

export function ontologyInputsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "ontology", ref],
    queryFn: () => fetchOntologyInputs(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

async function fetchOntologyInputs(repo: string, ref: string): Promise<OntologyInputs> {
  const [vocabularyFile, signals] = await Promise.all([
    fetchSkillText(repo, ref, "vocabulary.yml"),
    fetchProjectSignals(),
  ]);
  return { vocabularyText: vocabularyFile === null ? null : vocabularyFile.text, signals };
}

async function fetchProjectSignals(): Promise<ProjectSignals> {
  const repository = await fetchRepository();
  const branch = repository.default_branch;
  // ponytail: 트리가 아주 크면 GitHub 이 잘라서(truncated) 주므로 잘린 파일은 보지 못한다
  const files = await fetchTreeFiles("", branch);
  const paths = files.map((file) => file.path);
  const [manifestTexts, buildTexts] = await Promise.all([
    fetchFileTexts(pickShallowFiles(paths, ["package.json"]), branch),
    fetchFileTexts(pickShallowFiles(paths, BUILD_FILES), branch),
  ]);
  const dependencies = manifestTexts.flatMap(readDependencyNames);
  return {
    paths,
    dependencies: [...new Set(dependencies)],
    buildText: buildTexts.join("\n"),
  };
}

function pickShallowFiles(paths: string[], names: string[]): string[] {
  const found = paths.filter((path) => {
    const isInstalled = path.split("/").includes("node_modules");
    return names.includes(getFileName(path)) && !isInstalled;
  });
  return found.sort(compareDepth).slice(0, FILE_LIMIT);
}

function compareDepth(left: string, right: string): number {
  const leftDepth = left.split("/").length;
  const rightDepth = right.split("/").length;
  if (leftDepth !== rightDepth) {
    return leftDepth - rightDepth;
  }
  return left.localeCompare(right);
}

function fetchFileTexts(paths: string[], branch: string): Promise<string[]> {
  return Promise.all(
    paths.map(async (path) => {
      const file = await fetchTextFile(path, branch);
      return file === null ? "" : file.text;
    }),
  );
}

function readDependencyNames(packageJson: string): string[] {
  try {
    const manifest: { dependencies?: unknown; devDependencies?: unknown } = JSON.parse(packageJson);
    return [...getKeys(manifest.dependencies), ...getKeys(manifest.devDependencies)];
  } catch {
    return [];
  }
}

function getKeys(value: unknown): string[] {
  return typeof value === "object" && value !== null ? Object.keys(value) : [];
}
