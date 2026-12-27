import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { RAW_MEDIA_TYPE, getContentsPath, fetchFolder, fetchRawText, fetchTextFile } from "@/lib/github/contents";
import { fetchComments } from "@/lib/github/issue";
import { isTestComment } from "@/utils/comment-kind";
import type { TestResult } from "@/types/test-result";
import { findManifestPath } from "@/utils/manifest-path";
import { type RepoSurvey } from "@/types/repo-survey";
import type { CodeTree } from "@/types/code-tree";
import type { Comment } from "@/types/github/comment";
import type { FileContent } from "@/types/github/file-content";
import type { Repository } from "@/types/github/repository";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { WorkflowRunList } from "@/types/github/workflow-run-list";
import { readBase64Text } from "@/utils/base64";

const TEST_WORKFLOW_PATH = "/actions/workflows/claude-test.yml";
const RESULT_BRANCH = "claude-tests";
const RESULT_FOLDER = "tests";
const PR_FOLDER_NAME = /^pr-([1-9]\d{0,8})$/;
const RUN_COUNT = 50;
// GitHub 은 한꺼번에 많은 요청을 보내면 막으므로 나눠 읽는다
const SOURCES_AT_ONCE = 5;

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

export async function fetchRepoSurvey(): Promise<RepoSurvey | null> {
  const found = await getOrNull(api.get<CodeTree>("/git/trees/HEAD?recursive=1"), [404, 409]);
  if (found === null || found.truncated) {
    return null;
  }
  const files = found.tree.filter((entry) => entry.type === "blob");
  const paths = files.map((file) => file.path);
  const manifestPath = findManifestPath(paths);
  const manifest = manifestPath === null ? null : await fetchTextFile(manifestPath, null);
  return { paths: paths, manifest: manifest === null ? null : manifest.text };
}

async function fetchTestRuns(): Promise<readonly WorkflowRun[] | null> {
  const list = await getOrNull(api.get<WorkflowRunList>(`${TEST_WORKFLOW_PATH}/runs?per_page=${RUN_COUNT}`), [404]);
  return list === null ? null : list.workflow_runs;
}

async function fetchTestComments(prs: readonly number[]): Promise<ReadonlyMap<number, readonly Comment[]>> {
  const lists = await Promise.all(prs.map((pr) => fetchComments(pr)));
  return new Map(prs.map((pr, index): [number, Comment[]] => [pr, lists[index].filter(isTestComment)]));
}

function getResultPath(pr: number, name: string): string {
  return `${RESULT_FOLDER}/pr-${pr}/${name}`;
}

async function fetchTestResult(pr: number): Promise<TestResult | null> {
  const file = await fetchTextFile(getResultPath(pr, "result.json"), RESULT_BRANCH);
  return file === null ? null : JSON.parse(file.text);
}

export async function fetchTestFile(pr: number, name: string): Promise<string | null> {
  const file = await fetchTextFile(getResultPath(pr, name), RESULT_BRANCH);
  return file === null ? null : file.text;
}

export function fetchTestGraph(pr: number): Promise<string | null> {
  return getOrNull(fetchRawText(getResultPath(pr, "graph.json"), RESULT_BRANCH), [404]);
}

export function findLatestPr(names: readonly string[]): number | null {
  const numbers = names.flatMap((name): number[] => {
    const match = PR_FOLDER_NAME.exec(name);
    return match === null ? [] : [Number(match[1])];
  });
  return numbers.length === 0 ? null : Math.max(...numbers);
}

// ponytail: 결과가 가장 늦게 올라온 PR 이 아니라 번호가 가장 큰 PR 을 고른다
export async function fetchLatestTestedPr(): Promise<number | null> {
  const entries = await fetchFolder(RESULT_FOLDER, RESULT_BRANCH);
  return findLatestPr(entries.map((entry) => entry.name));
}

type FileResult = PromiseSettledResult<FileContent>;

async function fetchFileResults(paths: readonly string[]): Promise<FileResult[]> {
  const results: FileResult[] = [];
  for (let start = 0; start < paths.length; start += SOURCES_AT_ONCE) {
    const requests = paths.slice(start, start + SOURCES_AT_ONCE)
      .map((path) => api.get<FileContent>(getContentsPath(path, null)));
    results.push(...await Promise.allSettled(requests));
  }
  return results;
}

function isFailure(result: FileResult): result is PromiseRejectedResult {
  return result.status === "rejected";
}

function readResultText(result: FileResult): string | null {
  if (isFailure(result)) {
    return null;
  }
  const isTooBig = result.value.content === "" && result.value.size !== 0;
  return isTooBig ? null : readBase64Text(result.value.content);
}

async function fetchTestSources(paths: readonly string[]): Promise<(readonly [string, string | null])[]> {
  const results = await fetchFileResults(paths);
  const texts = results.map(readResultText);
  const lastFailure = results.findLast(isFailure) ?? null;
  if (lastFailure !== null && texts.every((text) => text === null)) {
    throw lastFailure.reason;
  }
  return paths.map((path, index): readonly [string, string | null] => [path, texts[index]]);
}

export function fetchCapture(pr: number, name: string): Promise<Blob> {
  return api.getBlob(getContentsPath(getResultPath(pr, `captures/${name}`), RESULT_BRANCH), RAW_MEDIA_TYPE);
}

export async function startTest(pr: number) {
  const repository = await api.get<Repository>("");
  await api.trigger(`${TEST_WORKFLOW_PATH}/dispatches`, { ref: repository.default_branch, inputs: { pr_number: String(pr) } });
}

export function testRunsOptions() {
  return queryOptions({
    queryKey: testQueryKeys.runs,
    queryFn: fetchTestRuns,
    refetchInterval: (query) =>
      query.state.data?.some((run) => run.status !== "completed") ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS,
  });
}

export function testCommentsOptions(prs: readonly number[]) {
  return queryOptions({
    queryKey: testQueryKeys.comments(prs),
    queryFn: () => fetchTestComments(prs),
    refetchInterval: RELOAD_INTERVAL_MS,
    placeholderData: (previous) => previous,
  });
}

export function testResultOptions(pr: number | null) {
  return queryOptions({
    queryKey: testQueryKeys.result(pr ?? 0),
    queryFn: () => fetchTestResult(pr ?? 0),
    enabled: pr !== null,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function testFileOptions(pr: number | null, uploadedAt: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.file(pr ?? 0, uploadedAt, name),
    queryFn: () => fetchTestFile(pr ?? 0, name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}

export function repoSurveyOptions() {
  return queryOptions({ queryKey: testQueryKeys.survey, queryFn: fetchRepoSurvey, staleTime: STALE_MS.repoSurvey });
}

export function testSourcesOptions(paths: readonly string[]) {
  return queryOptions({
    queryKey: testQueryKeys.catalogFiles(paths),
    queryFn: () => fetchTestSources(paths),
    enabled: paths.length > 0,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
}

export function testReportOptions(pr: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: testQueryKeys.catalogSteps(pr),
    queryFn: () => fetchTestFile(pr, "report.md"),
    enabled: isEnabled,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
  });
}
