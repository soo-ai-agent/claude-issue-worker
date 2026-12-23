import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { contentsPath, fetchFolder, fetchTextFile, type TextFile } from "@/api/contents";
import { fetchComments } from "@/api/issue";
import { isTestComment } from "@/features/dashboard/utils/work-rounds";
import type { TestResult } from "@/features/tests/types/tests";
import { manifestPathOf, type RepoSurvey } from "@/features/tests/utils/tester-setup";
import type { Comment, ContentEntry, FileContent, Repository, WorkflowRun, WorkflowRunList } from "@/types/github";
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
  comments: (prs: readonly number[]) => ["test-comments", ...prs] as const,
  result: (pr: number) => ["test-result", pr] as const,
  // at 은 결과를 올린 때. 다시 돌린 실행은 번호가 같아 이것으로 새 파일을 읽는다
  file: (pr: number, at: string, name: string) => ["test-file", pr, at, name] as const,
  capture: (pr: number, at: string, name: string) => ["test-capture", pr, at, name] as const,
  impact: (pr: number) => ["test-impact", pr] as const,
  graph: (pr: number) => ["test-graph", pr] as const,
  latestPr: ["test-latest-pr"] as const,
  survey: ["test-survey"] as const,
  catalogFiles: (paths: readonly string[]) => ["test-catalog-files", ...paths] as const,
  catalogSteps: (pr: number) => ["test-catalog-steps", pr] as const,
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
  const paths: string[] = tree.tree.filter((entry: { type: string }) => entry.type === "blob").map((entry: { path: string }) => entry.path);
  const manifestPath: string | null = manifestPathOf(paths);
  const manifest: TextFile | null = manifestPath === null ? null : await fetchTextFile(manifestPath, null);
  return { paths: paths, manifest: manifest === null ? null : manifest.text };
}

/** 테스트 실행입니다. 작업 저장소에 claude-test.yml 이 없으면(테스터를 쓰지 않으면) null 이에요. */
export async function fetchTestRuns(): Promise<readonly WorkflowRun[] | null> {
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
export async function fetchTestComments(prs: readonly number[]): Promise<ReadonlyMap<number, readonly Comment[]>> {
  const lists: Comment[][] = await Promise.all(prs.map((pr: number) => fetchComments(pr)));
  return new Map(prs.map((pr: number, index: number) => [pr, lists[index].filter(isTestComment)]));
}

function resultPath(pr: number, name: string): string {
  return `${RESULT_FOLDER}/pr-${pr}/${name}`;
}

/** PR 의 마지막 테스트 결과입니다. 테스터가 아직 올리지 않았으면(예전 엔진 포함) null 이에요. */
export async function fetchTestResult(pr: number): Promise<TestResult | null> {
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
  const numbers: number[] = names.flatMap((name: string) => {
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
  return latestPrOf(entries.map((entry: ContentEntry) => entry.name));
}

/**
 * 기본 브랜치의 테스트 파일들의 글입니다. 파일마다 요청이 하나라, GitHub 이 한꺼번에 많은 요청을 막지 않게 몇 개씩 나눠 보내요.
 * 읽지 못한 파일(없어짐, 1MB 를 넘어 글이 비어 옴, 잠깐의 실패)은 null 이에요. 하나도 읽지 못하면 그 오류를 던집니다.
 */
export async function fetchTestSources(paths: readonly string[]): Promise<(readonly [string, string | null])[]> {
  const sources: (readonly [string, string | null])[] = [];
  let failure: unknown = null;
  for (let start: number = 0; start < paths.length; start += SOURCE_BATCH) {
    const batch: readonly string[] = paths.slice(start, start + SOURCE_BATCH);
    const files: PromiseSettledResult<FileContent>[] = await Promise.allSettled(
      batch.map((path: string) => api.get<FileContent>(contentsPath(path, null))),
    );
    for (const [index, file] of files.entries()) {
      const isRead: boolean = file.status === "fulfilled" && (file.value.content !== "" || file.value.size === 0);
      failure = file.status === "rejected" ? file.reason : failure;
      sources.push([batch[index], file.status === "fulfilled" && isRead ? decodeBase64Text(file.value.content) : null]);
    }
  }
  if (failure !== null && sources.every(([, text]) => text === null)) {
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
