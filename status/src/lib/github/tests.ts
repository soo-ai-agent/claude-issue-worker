import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { contentsPath, fetchFolder, fetchTextFile, type TextFile } from "@/lib/github/contents";
import { fetchComments } from "@/lib/github/issue";
import { isTestComment } from "@/utils/comment-kind";
import type { TestResult } from "@/types/test-result";
import { manifestPathOf } from "@/utils/manifest-path";
import { type RepoSurvey } from "@/types/repo-survey";
import type { Comment } from "@/types/github/comment";
import type { ContentEntry } from "@/types/github/content-entry";
import type { FileContent } from "@/types/github/file-content";
import type { Repository } from "@/types/github/repository";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { WorkflowRunList } from "@/types/github/workflow-run-list";
import { decodeBase64Text } from "@/utils/base64";

// 엔진이 부르는 테스터 워크플로 파일 이름. 이름을 바꾸면 엔진도 찾지 못한다
const TEST_WORKFLOW_PATH: string = "/actions/workflows/claude-test.yml";
// 테스터가 PR 마다 마지막 결과를 두는 브랜치와 폴더. 엔진(test/test)의 DASHBOARD_BRANCH 와 같다
const RESULT_BRANCH: string = "claude-tests";
const RESULT_FOLDER: string = "tests";
const RUN_COUNT: number = 50;
// 테스트 파일을 한 번에 몇 개씩 읽는지
const SOURCE_BATCH: number = 5;

export const testQueryKeys = {
  runs: ["test-runs"] as const,
  comments: (prs: readonly number[]): readonly ["test-comments", ...number[]] => ["test-comments", ...prs] as const,
  result: (pr: number): readonly ["test-result", number] => ["test-result", pr] as const,
  // at 은 결과를 올린 때. 다시 돌린 실행은 번호가 같아 이것으로 새 파일을 읽는다
  file: (pr: number, at: string, name: string): readonly ["test-file", number, string, string] => ["test-file", pr, at, name] as const,
  capture: (pr: number, at: string, name: string): readonly ["test-capture", number, string, string] => ["test-capture", pr, at, name] as const,
  impact: (pr: number): readonly ["test-impact", number] => ["test-impact", pr] as const,
  graph: (pr: number): readonly ["test-graph", number] => ["test-graph", pr] as const,
  latestPr: ["test-latest-pr"] as const,
  survey: ["test-survey"] as const,
  catalogFiles: (paths: readonly string[]): readonly ["test-catalog-files", ...string[]] => ["test-catalog-files", ...paths] as const,
  catalogSteps: (pr: number): readonly ["test-catalog-steps", number] => ["test-catalog-steps", pr] as const,
};

/**
 * 테스터 설정을 추천하려고 기본 브랜치의 파일 목록과 package.json(없으면 pyproject.toml) 하나를 읽습니다.
 * 커밋이 없거나 저장소가 너무 커서 목록이 잘리면 null 이에요.
 */
export async function fetchRepoSurvey(): Promise<RepoSurvey | null> {
  let tree: { truncated: boolean; tree: { path: string; type: string }[] };
  try {
    tree = await api.get(`/git/trees/HEAD?recursive=1`);
  } catch (error) {
    // 커밋이 없는 저장소는 404 나 409 로 답한다
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return null;
    }
    throw error;
  }
  if (tree.truncated) {
    return null;
  }
  const paths: string[] = tree.tree.filter((entry: { type: string }): boolean => entry.type === "blob").map((entry: { path: string }): string => entry.path);
  const manifestPath: string | null = manifestPathOf(paths);
  const manifest: TextFile | null = manifestPath === null ? null : await fetchTextFile(manifestPath, null);
  return { paths: paths, manifest: manifest === null ? null : manifest.text };
}

/** 테스트 실행입니다. 작업 저장소에 claude-test.yml 이 없으면(테스터를 쓰지 않으면) null 이에요. */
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

/** PR 마다 테스터 결과 코멘트입니다. 오래된 것부터예요. */
async function fetchTestComments(prs: readonly number[]): Promise<ReadonlyMap<number, readonly Comment[]>> {
  const lists: Comment[][] = await Promise.all(prs.map((pr: number): Promise<Comment[]> => fetchComments(pr)));
  return new Map(prs.map((pr: number, index: number): [number, Comment[]] => [pr, lists[index].filter(isTestComment)]));
}

function resultPath(pr: number, name: string): string {
  return `${RESULT_FOLDER}/pr-${pr}/${name}`;
}

/** PR 의 마지막 테스트 결과입니다. 테스터가 아직 올리지 않았으면(예전 엔진 포함) null 이에요. */
async function fetchTestResult(pr: number): Promise<TestResult | null> {
  const file: TextFile | null = await fetchTextFile(resultPath(pr, "result.json"), RESULT_BRANCH);
  return file === null ? null : JSON.parse(file.text);
}

/** 마지막 결과와 함께 올린 글 파일(report.md, command.log, impact.json)입니다. 없으면 null 이에요. */
export async function fetchTestFile(pr: number, name: string): Promise<string | null> {
  const file: TextFile | null = await fetchTextFile(resultPath(pr, name), RESULT_BRANCH);
  return file === null ? null : file.text;
}

/**
 * 테스터가 올린 저장소 전체의 「누가 누구를 import 하나」 표(graph.json)의 글입니다. 없으면 null 이에요.
 * 큰 저장소는 1MB 를 넘을 수 있어 원문으로 받아요(JSON 응답은 1MB 가 넘으면 내용이 비어 와요).
 */
export async function fetchTestGraph(pr: number): Promise<string | null> {
  try {
    return await api.getText(contentsPath(resultPath(pr, "graph.json"), RESULT_BRANCH), "application/vnd.github.raw");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** 결과 폴더 이름(pr-N)들 가운데 가장 큰 PR 번호입니다. 하나도 없으면 null 이에요. */
export function latestPrOf(names: readonly string[]): number | null {
  const numbers: number[] = names.flatMap((name: string): number[] => {
    const match: RegExpExecArray | null = /^pr-([1-9]\d{0,8})$/.exec(name);
    return match === null ? [] : [Number(match[1])];
  });
  return numbers.length === 0 ? null : Math.max(...numbers);
}

/**
 * 테스터가 결과를 올려 둔 PR 가운데 가장 나중에 열린(번호가 가장 큰) PR 입니다. 없으면 null 이에요. 결과 폴더 목록을 한 번만 읽어요.
 * ponytail: 「가장 최근에 결과가 올라온 PR」이 아니라 번호가 가장 큰 PR 이다. 올라온 때를 알려면 요청이 더 든다
 */
export async function fetchLatestTestedPr(): Promise<number | null> {
  const entries: readonly ContentEntry[] = await fetchFolder(RESULT_FOLDER, RESULT_BRANCH);
  return latestPrOf(entries.map((entry: ContentEntry): string => entry.name));
}

/**
 * 기본 브랜치의 테스트 파일들의 글입니다. 파일마다 요청이 하나라, GitHub 이 한꺼번에 많은 요청을 막지 않게 몇 개씩 나눠 보내요.
 * 읽지 못한 파일(없어짐, 1MB 를 넘어 글이 비어 옴, 잠깐의 실패)은 null 이에요. 하나도 읽지 못하면 그 오류를 던집니다.
 */
async function fetchTestSources(paths: readonly string[]): Promise<(readonly [string, string | null])[]> {
  const sources: (readonly [string, string | null])[] = [];
  let failure: unknown = null;
  for (let start: number = 0; start < paths.length; start += SOURCE_BATCH) {
    const batch: readonly string[] = paths.slice(start, start + SOURCE_BATCH);
    const files: PromiseSettledResult<FileContent>[] = await Promise.allSettled(
      batch.map((path: string): Promise<FileContent> => api.get<FileContent>(contentsPath(path, null))),
    );
    for (const [index, file] of files.entries()) {
      const isRead: boolean = file.status === "fulfilled" && (file.value.content !== "" || file.value.size === 0);
      failure = file.status === "rejected" ? file.reason : failure;
      sources.push([batch[index], file.status === "fulfilled" && isRead ? decodeBase64Text(file.value.content) : null]);
    }
  }
  if (failure !== null && sources.every(([, text]): boolean => text === null)) {
    throw failure;
  }
  return sources;
}

/** 캡처 그림입니다. 1MB 가 넘으면 JSON 응답이 비므로 원문으로 받아요. */
export function fetchCapture(pr: number, name: string): Promise<Blob> {
  return api.getBlob(contentsPath(resultPath(pr, `captures/${name}`), RESULT_BRANCH), "application/vnd.github.raw");
}

/** 기본 브랜치의 claude-test.yml 로 PR 을 한 번 테스트해요. 테스터가 쓰고, 판정하고, 다음 역할을 띄워요. */
export async function startTest(pr: number): Promise<void> {
  const repository: Repository = await api.get<Repository>("");
  await api.trigger(`${TEST_WORKFLOW_PATH}/dispatches`, { ref: repository.default_branch, inputs: { pr_number: String(pr) } });
}

/** 테스트 실행 목록 조회의 옵션입니다. 도는 테스트가 있으면 더 자주 읽어요. */
export function testRunsOptions() {
  return queryOptions({
    queryKey: testQueryKeys.runs,
    queryFn: fetchTestRuns,
    refetchInterval: (query): number =>
      query.state.data?.some((run: WorkflowRun): boolean => run.status !== "completed") ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS,
  });
}

/** PR 마다 테스터 결과 코멘트 조회의 옵션입니다. PR 이 늘어 키가 바뀌어도 앞의 결과를 보이고 있어요. */
export function testCommentsOptions(prs: readonly number[]) {
  return queryOptions({
    queryKey: testQueryKeys.comments(prs),
    queryFn: (): Promise<ReadonlyMap<number, readonly Comment[]>> => fetchTestComments(prs),
    refetchInterval: RELOAD_INTERVAL_MS,
    placeholderData: (previous: ReadonlyMap<number, readonly Comment[]> | undefined): ReadonlyMap<number, readonly Comment[]> | undefined => previous,
  });
}

/** PR 의 마지막 테스트 결과(result.json) 조회의 옵션입니다. pr 이 null 이면 읽지 않아요. */
export function testResultOptions(pr: number | null) {
  return queryOptions({
    queryKey: testQueryKeys.result(pr ?? 0),
    queryFn: (): Promise<TestResult | null> => fetchTestResult(pr ?? 0),
    enabled: pr !== null,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

/** 마지막 결과와 함께 올린 글 파일 조회의 옵션입니다. 결과가 바뀌면(at) 다시 읽어요. pr 이 null 이면 읽지 않아요. */
export function testFileOptions(pr: number | null, at: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.file(pr ?? 0, at, name),
    queryFn: (): Promise<string | null> => fetchTestFile(pr ?? 0, name),
    enabled: pr !== null,
    staleTime: Infinity,
  });
}

/** 저장소 살펴보기 조회의 옵션입니다. 한 화면의 여러 곳이 함께 읽으므로, 파일 목록을 잠깐 사이에 다시 받지 않아요. */
export function repoSurveyOptions() {
  return queryOptions({ queryKey: testQueryKeys.survey, queryFn: fetchRepoSurvey, staleTime: STALE_MS.repoSurvey });
}

/** 테스트 파일들의 글 조회의 옵션입니다. 자주 바뀌지 않아, 창으로 돌아올 때마다 수십 개를 다시 받지 않아요. */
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

/** PR 의 테스터 보고(report.md) 조회의 옵션입니다. PR 마다 따로 캐시해서, 새 PR 이 생겨도 그 보고 하나만 받아요. */
export function testReportOptions(pr: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: testQueryKeys.catalogSteps(pr),
    queryFn: (): Promise<string | null> => fetchTestFile(pr, "report.md"),
    enabled: isEnabled,
    staleTime: STALE_MS.testCatalog,
    refetchOnWindowFocus: false,
  });
}
