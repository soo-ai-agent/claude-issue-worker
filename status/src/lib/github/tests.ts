import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getContentsPath, fetchFolder, fetchTextFile, type TextFile } from "@/lib/github/contents";
import { fetchComments } from "@/lib/github/issue";
import { isTestComment } from "@/utils/comment-kind";
import type { TestResult } from "@/types/test-result";
import { findManifestPath } from "@/utils/manifest-path";
import { type RepoSurvey } from "@/types/repo-survey";
import type { Comment } from "@/types/github/comment";
import type { ContentEntry } from "@/types/github/content-entry";
import type { FileContent } from "@/types/github/file-content";
import type { Repository } from "@/types/github/repository";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { WorkflowRunList } from "@/types/github/workflow-run-list";
import { readBase64Text } from "@/utils/base64";

const TEST_WORKFLOW_PATH: string = "/actions/workflows/claude-test.yml";
const RESULT_BRANCH: string = "claude-tests";
const RESULT_FOLDER: string = "tests";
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

export async function fetchRepoSurvey(): Promise<RepoSurvey | null> {
  let tree: { truncated: boolean; tree: { path: string; type: string }[] };
  try {
    tree = await api.get(`/git/trees/HEAD?recursive=1`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return null;
    }
    throw error;
  }
  if (tree.truncated) {
    return null;
  }
  const paths: string[] = tree.tree.filter((entry: { type: string }): boolean => entry.type === "blob").map((entry: { path: string }): string => entry.path);
  const manifestPath: string | null = findManifestPath(paths);
  const manifest: TextFile | null = manifestPath === null ? null : await fetchTextFile(manifestPath, null);
  return { paths: paths, manifest: manifest === null ? null : manifest.text };
}

async function fetchTestRuns(): Promise<readonly WorkflowRun[] | null> {
  try {
    const list: WorkflowRunList = await api.get<WorkflowRunList>(`${TEST_WORKFLOW_PATH}/runs?per_page=${RUN_COUNT}`);
    return list.workflow_runs;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

async function fetchTestComments(prs: readonly number[]): Promise<ReadonlyMap<number, readonly Comment[]>> {
  const lists: Comment[][] = await Promise.all(prs.map((pr: number): Promise<Comment[]> => fetchComments(pr)));
  return new Map(prs.map((pr: number, index: number): [number, Comment[]] => [pr, lists[index].filter(isTestComment)]));
}

function getResultPath(pr: number, name: string): string {
  return `${RESULT_FOLDER}/pr-${pr}/${name}`;
}

async function fetchTestResult(pr: number): Promise<TestResult | null> {
  const file: TextFile | null = await fetchTextFile(getResultPath(pr, "result.json"), RESULT_BRANCH);
  return file === null ? null : JSON.parse(file.text);
}

export async function fetchTestFile(pr: number, name: string): Promise<string | null> {
  const file: TextFile | null = await fetchTextFile(getResultPath(pr, name), RESULT_BRANCH);
  return file === null ? null : file.text;
}

export async function fetchTestGraph(pr: number): Promise<string | null> {
  try {
    return await api.getText(getContentsPath(getResultPath(pr, "graph.json"), RESULT_BRANCH), "application/vnd.github.raw");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function findLatestPr(names: readonly string[]): number | null {
  const numbers: number[] = names.flatMap((name: string): number[] => {
    const match: RegExpExecArray | null = /^pr-([1-9]\d{0,8})$/.exec(name);
    return match === null ? [] : [Number(match[1])];
  });
  return numbers.length === 0 ? null : Math.max(...numbers);
}

// ponytail: 결과가 가장 늦게 올라온 PR 이 아니라 번호가 가장 큰 PR 을 고른다
export async function fetchLatestTestedPr(): Promise<number | null> {
  const entries: readonly ContentEntry[] = await fetchFolder(RESULT_FOLDER, RESULT_BRANCH);
  return findLatestPr(entries.map((entry: ContentEntry): string => entry.name));
}

async function fetchTestSources(paths: readonly string[]): Promise<(readonly [string, string | null])[]> {
  const sources: (readonly [string, string | null])[] = [];
  let failure: unknown = null;
  for (let start: number = 0; start < paths.length; start += SOURCES_AT_ONCE) {
    const batch: readonly string[] = paths.slice(start, start + SOURCES_AT_ONCE);
    const files: PromiseSettledResult<FileContent>[] = await Promise.allSettled(
      batch.map((path: string): Promise<FileContent> => api.get<FileContent>(getContentsPath(path, null))),
    );
    for (const [index, file] of files.entries()) {
      const isRead: boolean = file.status === "fulfilled" && (file.value.content !== "" || file.value.size === 0);
      failure = file.status === "rejected" ? file.reason : failure;
      sources.push([batch[index], file.status === "fulfilled" && isRead ? readBase64Text(file.value.content) : null]);
    }
  }
  if (failure !== null && sources.every(([, text]): boolean => text === null)) {
    throw failure;
  }
  return sources;
}

export function fetchCapture(pr: number, name: string): Promise<Blob> {
  return api.getBlob(getContentsPath(getResultPath(pr, `captures/${name}`), RESULT_BRANCH), "application/vnd.github.raw");
}

export async function startTest(pr: number): Promise<void> {
  const repository: Repository = await api.get<Repository>("");
  await api.trigger(`${TEST_WORKFLOW_PATH}/dispatches`, { ref: repository.default_branch, inputs: { pr_number: String(pr) } });
}

export function testRunsOptions() {
  return queryOptions({
    queryKey: testQueryKeys.runs,
    queryFn: fetchTestRuns,
    refetchInterval: (query): number =>
      query.state.data?.some((run: WorkflowRun): boolean => run.status !== "completed") ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS,
  });
}

export function testCommentsOptions(prs: readonly number[]) {
  return queryOptions({
    queryKey: testQueryKeys.comments(prs),
    queryFn: (): Promise<ReadonlyMap<number, readonly Comment[]>> => fetchTestComments(prs),
    refetchInterval: RELOAD_INTERVAL_MS,
    placeholderData: (previous: ReadonlyMap<number, readonly Comment[]> | undefined): ReadonlyMap<number, readonly Comment[]> | undefined => previous,
  });
}

export function testResultOptions(pr: number | null) {
  return queryOptions({
    queryKey: testQueryKeys.result(pr ?? 0),
    queryFn: (): Promise<TestResult | null> => fetchTestResult(pr ?? 0),
    enabled: pr !== null,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function testFileOptions(pr: number | null, uploadedAt: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.file(pr ?? 0, uploadedAt, name),
    queryFn: (): Promise<string | null> => fetchTestFile(pr ?? 0, name),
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
    queryFn: (): Promise<(readonly [string, string | null])[]> => fetchTestSources(paths),
    enabled: paths.length > 0,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
    placeholderData: (previous: (readonly [string, string | null])[] | undefined): (readonly [string, string | null])[] | undefined => previous,
  });
}

export function testReportOptions(pr: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: testQueryKeys.catalogSteps(pr),
    queryFn: (): Promise<string | null> => fetchTestFile(pr, "report.md"),
    enabled: isEnabled,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
  });
}
