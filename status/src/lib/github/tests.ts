import { keepPreviousData, queryOptions, type Query } from "@tanstack/react-query";

import { EngineWorkflow } from "@/config/engine";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getTreeAt } from "@/lib/github/branch";
import { getComments } from "@/lib/github/comments";
import { NO_FILE, RAW_MEDIA_TYPE, getContentsPath, getFolderEntries, getRawText, getTextFile, type TextFile } from "@/lib/github/contents";
import { findWorkflowRuns, startWorkflow } from "@/lib/github/run";
import { isTestComment } from "@/utils/comment-kind";
import { findManifestPath } from "@/utils/manifest-path";
import { readBase64Text } from "@/utils/base64";
import type { CodeTree, RepoSurvey, TestResult, TestSources, TreeEntry } from "@/types/shared";
import type { Comment, FileContent, ContentEntry, WorkflowRun } from "@/types/github";

const RESULT_BRANCH: string = "claude-tests";
const RESULT_FOLDER: string = "tests";
// 예: pr-28
const PR_FOLDER_NAME: RegExp = /^pr-([1-9]\d{0,8})$/;
const RUN_COUNT: number = 50;
// GitHub 은 한꺼번에 많은 요청을 보내면 막으므로 나눠 읽는다
const SOURCES_AT_ONCE: number = 5;

export const testQueryKeys = {
  runs: ["test-runs"] as const,
  comments: (prs: readonly number[]): readonly ["test-comments", ...number[]] => ["test-comments", ...prs] as const,
  result: (pr: number): readonly ["test-result", number] => ["test-result", pr] as const,
  file: (pr: number, uploadedAt: string, name: string): readonly ["test-file", number, string, string] => ["test-file", pr, uploadedAt, name] as const,
  capture: (pr: number, uploadedAt: string, name: string): readonly ["test-capture", number, string, string] => ["test-capture", pr, uploadedAt, name] as const,
  impact: (pr: number): readonly ["test-impact", number] => ["test-impact", pr] as const,
  graph: (pr: number): readonly ["test-graph", number] => ["test-graph", pr] as const,
  latestPr: ["test-latest-pr"] as const,
  survey: ["test-survey"] as const,
  catalogFiles: (paths: readonly string[]): readonly ["test-catalog-files", ...string[]] => ["test-catalog-files", ...paths] as const,
  catalogSteps: (pr: number): readonly ["test-catalog-steps", number] => ["test-catalog-steps", pr] as const,
};

export async function getRepoSurvey(): Promise<RepoSurvey | null> {
  const found: CodeTree | null = await getOrNull(getTreeAt("HEAD"), [404, 409]);
  if (found === null || found.truncated) {
    return null;
  }
  const files: TreeEntry[] = found.tree.filter((entry: TreeEntry): boolean => entry.type === "blob");
  const paths: string[] = files.map((file: TreeEntry): string => file.path);
  const manifestPath: string | null = findManifestPath(paths);
  if (manifestPath === null) {
    return { paths, manifest: "" };
  }
  const manifest: TextFile = (await getTextFile(manifestPath)) ?? NO_FILE;
  return { paths, manifest: manifest.text };
}

async function getTestComments(prs: readonly number[]): Promise<Map<number, Comment[]>> {
  const lists: Comment[][] = await Promise.all(prs.map((pr: number): Promise<Comment[]> => getComments(pr)));
  const commentsByPr: Map<number, Comment[]> = new Map<number, Comment[]>();
  prs.forEach((pr: number, index: number): void => {
    commentsByPr.set(pr, lists[index].filter(isTestComment));
  });
  return commentsByPr;
}

function getResultPath(pr: number, name: string): string {
  return `${RESULT_FOLDER}/pr-${pr}/${name}`;
}

async function getTestResult(pr: number): Promise<TestResult | null> {
  const file: TextFile | null = await getTextFile(getResultPath(pr, "result.json"), RESULT_BRANCH);
  return file === null ? null : JSON.parse(file.text);
}

export async function getTestFile(pr: number, name: string): Promise<string> {
  const file: TextFile = (await getTextFile(getResultPath(pr, name), RESULT_BRANCH)) ?? NO_FILE;
  return file.text;
}

export async function getTestGraph(pr: number): Promise<string> {
  const graph: string | null = await getOrNull(getRawText(getResultPath(pr, "graph.json"), RESULT_BRANCH), [404]);
  return graph ?? "";
}

export function findLatestPr(names: readonly string[]): number | null {
  let latestPr: number | null = null;
  for (const name of names) {
    const match: RegExpExecArray | null = PR_FOLDER_NAME.exec(name);
    if (match === null) {
      continue;
    }
    const pr: number = Number(match[1]);
    if (latestPr === null || pr > latestPr) {
      latestPr = pr;
    }
  }
  return latestPr;
}

// ponytail: 결과가 가장 늦게 올라온 PR 이 아니라 번호가 가장 큰 PR 을 고른다
export async function getLatestTestedPr(): Promise<number | null> {
  const entries: ContentEntry[] = await getFolderEntries(RESULT_FOLDER, RESULT_BRANCH);
  return findLatestPr(entries.map((entry: ContentEntry): string => entry.name));
}

async function getFileResults(paths: readonly string[]): Promise<PromiseSettledResult<FileContent>[]> {
  const results: PromiseSettledResult<FileContent>[] = [];
  for (let start: number = 0; start < paths.length; start += SOURCES_AT_ONCE) {
    const somePaths: string[] = paths.slice(start, start + SOURCES_AT_ONCE);
    const requests: Promise<FileContent>[] = somePaths.map((path: string): Promise<FileContent> => api.get<FileContent>(getContentsPath(path)));
    results.push(...(await Promise.allSettled(requests)));
  }
  return results;
}

// GitHub 은 1MB 를 넘는 파일의 content 를 비워 보낸다
function isTooBig({ content, size }: FileContent): boolean {
  return content === "" && size !== 0;
}

async function getTestSources(paths: readonly string[]): Promise<TestSources> {
  const sources: TestSources = { texts: [], missingPaths: [] };
  const results: PromiseSettledResult<FileContent>[] = await getFileResults(paths);
  results.forEach((result: PromiseSettledResult<FileContent>, index: number): void => {
    if (result.status === "rejected" || isTooBig(result.value)) {
      sources.missingPaths.push(paths[index]);
    } else {
      sources.texts.push([paths[index], readBase64Text(result.value.content)]);
    }
  });
  const failures: PromiseRejectedResult[] = results.filter((result: PromiseSettledResult<FileContent>): result is PromiseRejectedResult => result.status === "rejected");
  if (sources.texts.length === 0 && failures.length > 0) {
    throw failures[failures.length - 1].reason;
  }
  return sources;
}

export function getCapture(pr: number, name: string): Promise<Blob> {
  return api.getBlob(getContentsPath(getResultPath(pr, `captures/${name}`), RESULT_BRANCH), RAW_MEDIA_TYPE);
}

export function startTest(pr: number): Promise<void> {
  return startWorkflow(EngineWorkflow.TEST, { pr_number: String(pr) });
}

export function testRunsOptions() {
  return queryOptions({
    queryKey: testQueryKeys.runs,
    queryFn: (): Promise<WorkflowRun[] | null> => findWorkflowRuns(EngineWorkflow.TEST, RUN_COUNT),
    refetchInterval: (query: Query<WorkflowRun[] | null, Error, WorkflowRun[] | null, readonly ["test-runs"]>): number => {
      const runs: WorkflowRun[] = query.state.data ?? [];
      const isRunning: boolean = runs.some((run: WorkflowRun): boolean => run.status !== "completed");
      return isRunning ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
}

export function testCommentsOptions(prs: readonly number[]) {
  return queryOptions({
    queryKey: testQueryKeys.comments(prs),
    queryFn: (): Promise<Map<number, Comment[]>> => getTestComments(prs),
    refetchInterval: RELOAD_INTERVAL_MS,
    placeholderData: keepPreviousData,
  });
}

export function testResultOptions(pr: number) {
  return queryOptions({
    queryKey: testQueryKeys.result(pr),
    queryFn: (): Promise<TestResult | null> => getTestResult(pr),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function testFileOptions(pr: number, uploadedAt: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.file(pr, uploadedAt, name),
    queryFn: (): Promise<string> => getTestFile(pr, name),
    staleTime: Infinity,
  });
}

export function repoSurveyOptions() {
  return queryOptions({
    queryKey: testQueryKeys.survey,
    queryFn: getRepoSurvey,
    staleTime: STALE_MS.repoSurvey,
  });
}

export function testSourcesOptions(paths: readonly string[]) {
  return queryOptions({
    queryKey: testQueryKeys.catalogFiles(paths),
    queryFn: (): Promise<TestSources> => getTestSources(paths),
    enabled: paths.length > 0,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });
}

export function testReportOptions(pr: number) {
  return queryOptions({
    queryKey: testQueryKeys.catalogSteps(pr),
    queryFn: (): Promise<string> => getTestFile(pr, "report.md"),
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
  });
}
