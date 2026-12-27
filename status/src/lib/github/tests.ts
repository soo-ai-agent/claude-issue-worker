// 테스터가 claude-tests 브랜치에 올린 결과와, 저장소에 있는 테스트 파일을 읽는다
import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import {
  RAW_MEDIA_TYPE,
  getContentsPath,
  fetchFolder,
  fetchRawText,
  fetchTextFile,
} from "@/lib/github/contents";
import { fetchComments } from "@/lib/github/issue";
import { isTestComment } from "@/utils/comment-kind";
import { findManifestPath } from "@/utils/manifest-path";
import { readBase64Text } from "@/utils/base64";
import type { CodeTree, RepoSurvey, TestResult } from "@/types/shared";
import type {
  Comment,
  FileContent,
  Repository,
  WorkflowRun,
  WorkflowRunList,
} from "@/types/github";

const TEST_WORKFLOW_PATH = "/actions/workflows/claude-test.yml";
const RESULT_BRANCH = "claude-tests";
const RESULT_FOLDER = "tests";
// PR 하나의 결과 폴더. 예: pr-28
const PR_FOLDER_NAME = /^pr-([1-9]\d{0,8})$/;
const RUN_COUNT = 50;
// GitHub 은 한꺼번에 많은 요청을 보내면 막으므로 나눠 읽는다
const SOURCES_AT_ONCE = 5;

export const testQueryKeys = {
  runs: ["test-runs"] as const,
  comments: (prs: number[]) => ["test-comments", ...prs] as const,
  result: (pr: number) => ["test-result", pr] as const,
  file: (pr: number, uploadedAt: string, name: string) =>
    ["test-file", pr, uploadedAt, name] as const,
  capture: (pr: number, uploadedAt: string, name: string) =>
    ["test-capture", pr, uploadedAt, name] as const,
  impact: (pr: number) => ["test-impact", pr] as const,
  graph: (pr: number) => ["test-graph", pr] as const,
  latestPr: ["test-latest-pr"] as const,
  survey: ["test-survey"] as const,
  catalogFiles: (paths: string[]) => ["test-catalog-files", ...paths] as const,
  catalogSteps: (pr: number) => ["test-catalog-steps", pr] as const,
};

// 저장소에 어떤 파일이 있는지. 목록이 너무 커서 잘렸거나 커밋이 없으면 null
export async function fetchRepoSurvey(): Promise<RepoSurvey | null> {
  const found = await getOrNull(api.get<CodeTree>("/git/trees/HEAD?recursive=1"), [404, 409]);
  if (found === null || found.truncated) {
    return null;
  }
  const files = found.tree.filter((entry) => entry.type === "blob");
  const paths = files.map((file) => file.path);
  const manifestPath = findManifestPath(paths);
  if (manifestPath === null) {
    return { paths, manifest: null };
  }
  const manifest = await fetchTextFile(manifestPath, null);
  return { paths, manifest: manifest === null ? null : manifest.text };
}

async function fetchTestRuns(): Promise<WorkflowRun[] | null> {
  const list = await getOrNull(
    api.get<WorkflowRunList>(`${TEST_WORKFLOW_PATH}/runs?per_page=${RUN_COUNT}`),
    [404],
  );
  return list === null ? null : list.workflow_runs;
}

async function fetchTestComments(prs: number[]): Promise<Map<number, Comment[]>> {
  const lists = await Promise.all(prs.map((pr) => fetchComments(pr)));
  const commentsByPr = new Map<number, Comment[]>();
  prs.forEach((pr, index) => {
    commentsByPr.set(pr, lists[index].filter(isTestComment));
  });
  return commentsByPr;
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

export function findLatestPr(names: string[]): number | null {
  let latestPr: number | null = null;
  for (const name of names) {
    const match = PR_FOLDER_NAME.exec(name);
    if (match === null) {
      continue;
    }
    const pr = Number(match[1]);
    if (latestPr === null || pr > latestPr) {
      latestPr = pr;
    }
  }
  return latestPr;
}

// ponytail: 결과가 가장 늦게 올라온 PR 이 아니라 번호가 가장 큰 PR 을 고른다
export async function fetchLatestTestedPr(): Promise<number | null> {
  const entries = await fetchFolder(RESULT_FOLDER, RESULT_BRANCH);
  return findLatestPr(entries.map((entry) => entry.name));
}

type FileResult = PromiseSettledResult<FileContent>;

async function fetchFileResults(paths: string[]): Promise<FileResult[]> {
  const results: FileResult[] = [];
  for (let start = 0; start < paths.length; start += SOURCES_AT_ONCE) {
    const somePaths = paths.slice(start, start + SOURCES_AT_ONCE);
    const requests = somePaths.map((path) => api.get<FileContent>(getContentsPath(path, null)));
    results.push(...(await Promise.allSettled(requests)));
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
  // GitHub 는 1MB 를 넘는 파일의 content 를 비워 보낸다
  const isTooBig = result.value.content === "" && result.value.size !== 0;
  return isTooBig ? null : readBase64Text(result.value.content);
}

// [파일 경로, 내용]의 목록. 읽지 못한 파일의 내용은 null 이고, 하나도 읽지 못했으면 실패로 던진다
async function fetchTestSources(paths: string[]): Promise<[string, string | null][]> {
  const results = await fetchFileResults(paths);
  const texts = results.map(readResultText);
  const lastFailure = results.findLast(isFailure);
  if (lastFailure !== undefined && texts.every((text) => text === null)) {
    throw lastFailure.reason;
  }
  return paths.map((path, index) => [path, texts[index]]);
}

export function fetchCapture(pr: number, name: string): Promise<Blob> {
  return api.getBlob(
    getContentsPath(getResultPath(pr, `captures/${name}`), RESULT_BRANCH),
    RAW_MEDIA_TYPE,
  );
}

export async function startTest(pr: number) {
  const repository = await api.get<Repository>("");
  await api.trigger(`${TEST_WORKFLOW_PATH}/dispatches`, {
    ref: repository.default_branch,
    inputs: { pr_number: String(pr) },
  });
}

export function testRunsOptions() {
  return queryOptions({
    queryKey: testQueryKeys.runs,
    queryFn: fetchTestRuns,
    // 아직 도는 실행이 있으면 더 자주 다시 받는다
    refetchInterval: (query) => {
      const runs = query.state.data ?? [];
      const isRunning = runs.some((run) => run.status !== "completed");
      return isRunning ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
}

export function testCommentsOptions(prs: number[]) {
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
  return queryOptions({
    queryKey: testQueryKeys.survey,
    queryFn: fetchRepoSurvey,
    staleTime: STALE_MS.repoSurvey,
  });
}

export function testSourcesOptions(paths: string[]) {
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
