import type { Repository } from "@/types/github";
import { queryOptions } from "@tanstack/react-query";

import { NO_FILE, getTextFile, type TextFile } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import { getSkillFile, getTreeFiles } from "@/features/skills/api/shared-skills";
import { getFileName } from "@/features/skills/utils/ontology";
import type { OntologyInputs, ProjectSignals } from "@/features/skills/types";
import type { TreeEntry } from "@/types/shared";

const BUILD_FILES: string[] = ["build.gradle", "build.gradle.kts", "settings.gradle", "settings.gradle.kts", "pom.xml"];
// ponytail: 파일마다 요청이 하나씩 가서 몇 개만 읽으므로, 큰 모노레포의 깊은 모듈은 놓칠 수 있다
const FILE_LIMIT: number = 10;

export function ontologyInputsOptions(repo: string, ref: string) {
  return queryOptions({
    queryKey: ["shared-skills", repo, "ontology", ref],
    queryFn: (): Promise<OntologyInputs> => getOntologyInputs(repo, ref),
    enabled: repo !== "" && ref !== "",
  });
}

async function getOntologyInputs(repo: string, ref: string): Promise<OntologyInputs> {
  const [vocabularyFile, signals]: [TextFile | null, ProjectSignals] = await Promise.all([getSkillFile(repo, ref, "vocabulary.yml"), getProjectSignals()]);
  return { vocabularyText: vocabularyFile === null ? null : vocabularyFile.text, signals };
}

async function getProjectSignals(): Promise<ProjectSignals> {
  const repository: Repository = await getRepository();
  const branch: string = repository.default_branch;
  // ponytail: 트리가 아주 크면 GitHub 이 잘라서(truncated) 주므로 잘린 파일은 보지 못한다
  const files: TreeEntry[] = await getTreeFiles("", branch);
  const paths: string[] = files.map((file: TreeEntry): string => file.path);
  const [manifestTexts, buildTexts]: [string[], string[]] = await Promise.all([
    getFileTexts(pickShallowFiles(paths, ["package.json"]), branch),
    getFileTexts(pickShallowFiles(paths, BUILD_FILES), branch),
  ]);
  const dependencies: string[] = manifestTexts.flatMap(readDependencyNames);
  return {
    paths,
    dependencies: [...new Set(dependencies)],
    buildText: buildTexts.join("\n"),
  };
}

function pickShallowFiles(paths: readonly string[], names: readonly string[]): string[] {
  const found: string[] = paths.filter((path: string): boolean => {
    const isInstalled: boolean = path.split("/").includes("node_modules");
    return names.includes(getFileName(path)) && !isInstalled;
  });
  return found.sort(compareDepth).slice(0, FILE_LIMIT);
}

function compareDepth(left: string, right: string): number {
  const leftDepth: number = left.split("/").length;
  const rightDepth: number = right.split("/").length;
  if (leftDepth !== rightDepth) {
    return leftDepth - rightDepth;
  }
  return left.localeCompare(right);
}

function getFileTexts(paths: readonly string[], branch: string): Promise<string[]> {
  return Promise.all(
    paths.map(async (path: string): Promise<string> => {
      const file: TextFile = (await getTextFile(path, branch)) ?? NO_FILE;
      return file.text;
    }),
  );
}

interface PackageManifest {
  dependencies?: unknown;
  devDependencies?: unknown;
}

function readDependencyNames(packageJson: string): string[] {
  try {
    const manifest: PackageManifest = JSON.parse(packageJson);
    return [...getKeys(manifest.dependencies), ...getKeys(manifest.devDependencies)];
  } catch {
    return [];
  }
}

function getKeys(value: unknown): string[] {
  return typeof value === "object" && value !== null ? Object.keys(value) : [];
}
