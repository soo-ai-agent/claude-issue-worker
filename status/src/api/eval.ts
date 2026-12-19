import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { contentsPath, fetchFolder } from "@/api/contents";
import type { EvalCase, EvalGrader, EvalPoint, EvalSource, EvalSummary } from "@/features/eval/types/eval";
import { uniqueHistory } from "@/features/eval/utils/compare";
import { resultPathOf, sourceParamOf } from "@/features/eval/utils/source";
import type { ContentEntry, Repository } from "@/types/github";

/** 엔진의 eval 역할이 기본 브랜치의 결과를 쌓는 브랜치입니다. */
export const EVAL_BRANCH: string = "claude-eval";

/** 작업 저장소에 복사해 두는 Eval 워크플로입니다. 설정의 CLAUDE_EVAL_WORKFLOW 로 바꿀 수 있습니다. */
export const EVAL_WORKFLOW: string = "claude-eval.yml";

/** 설정에 적은 Eval 워크플로 파일 이름입니다. 엔진의 next-role.sh, watch 와 같은 값을 씁니다. */
export function evalWorkflowOf(values: Readonly<Record<string, string>>): string {
  return values.CLAUDE_EVAL_WORKFLOW || EVAL_WORKFLOW;
}

/** 기본 브랜치에서 Eval 워크플로를 한 번 띄웁니다. 결과는 몇 분 뒤 기록 브랜치에 쌓입니다. */
export async function runEval(workflow: string): Promise<void> {
  const repository: Repository = await api.get<Repository>("");
  await api.trigger<{ ref: string }>(`/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, { ref: repository.default_branch });
}

// 결과 파일은 1MB 를 넘을 수 있다. JSON 응답은 그때 content 가 비어, 원문(raw)으로 받는다. 없으면 null
async function fetchEvalFile(path: string): Promise<string | null> {
  try {
    return await api.getText(contentsPath(path, EVAL_BRANCH), "application/vnd.github.raw");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

// 엔진의 margin 기본값. 예전 결과에는 margin 이 없다
const DEFAULT_MARGIN: number = 0.1;
const PULL_FILE: RegExp = /^(\d+)\.json$/;

export const evalQueryKeys = {
  skills: ["eval-skills"] as const,
  history: (skill: string) => ["eval-history", skill] as const,
  pulls: (skill: string) => ["eval-pulls", skill] as const,
  none: ["eval-none"] as const,
  result: (skill: string, source: EvalSource) => ["eval-result", skill, sourceParamOf(source)] as const,
  failures: (skill: string) => ["eval-failures", skill] as const,
};

type RawPoint = Partial<EvalPoint> & Pick<EvalPoint, "sha" | "at" | "model" | "judgeModel" | "runs" | "costUsd" | "overall" | "criteria">;
type RawCase = Partial<EvalCase> & Pick<EvalCase, "name" | "score" | "criteria" | "failures">;
type RawSummary = RawPoint & Partial<EvalSummary> & { readonly skill: string; readonly cases: readonly RawCase[] };

// 묶음 지표와 채점기 칸은 나중에 생겨, 그 전에 쌓인 결과에는 없다. 화면이 빈 값을 한 가지로만 다루게 여기서 채운다
function pointOf(raw: RawPoint): EvalPoint {
  return {
    ...raw,
    gatePassRate: raw.gatePassRate ?? null,
    allGatesPass: raw.allGatesPass ?? null,
    judgeRepro: raw.judgeRepro ?? null,
    latencyP50: raw.latencyP50 ?? null,
    partial: raw.partial ?? false,
  };
}

function caseOf(raw: RawCase): EvalCase {
  const graders: readonly EvalGrader[] = raw.graders ?? [];
  return {
    ...raw,
    description: raw.description ?? "",
    tags: raw.tags ?? [],
    allPassed: raw.allPassed ?? raw.failures.length === 0,
    graders: graders,
    output: raw.output ?? "",
  };
}

function summaryOf(raw: RawSummary): EvalSummary {
  return {
    ...pointOf(raw),
    skill: raw.skill,
    pr: raw.pr ?? null,
    margin: raw.margin ?? DEFAULT_MARGIN,
    cases: raw.cases.map(caseOf),
  };
}

/** 결과가 쌓인 스킬입니다. 기록 브랜치가 아직 없으면 빈 목록입니다. */
export async function fetchEvalSkills(): Promise<readonly string[]> {
  const entries: readonly ContentEntry[] = await fetchFolder("results", EVAL_BRANCH);
  return entries.filter((entry: ContentEntry) => entry.type === "dir").map((entry: ContentEntry) => entry.name);
}

export async function fetchEvalHistory(skill: string): Promise<readonly EvalPoint[]> {
  const text: string | null = await fetchEvalFile(`results/${skill}/history.json`);
  return text === null ? [] : uniqueHistory((JSON.parse(text) as RawPoint[]).map(pointOf));
}

/** 결과 하나입니다. 기본 브랜치 최신, 커밋, PR 의 결과를 읽습니다. 없으면 null 입니다. */
export async function fetchEvalResult(skill: string, source: EvalSource): Promise<EvalSummary | null> {
  const text: string | null = await fetchEvalFile(resultPathOf(skill, source));
  return text === null ? null : summaryOf(JSON.parse(text));
}

/** 결과가 남은 PR 번호입니다. 최근 PR 이 먼저입니다. */
export async function fetchEvalPulls(skill: string): Promise<readonly number[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`results/${skill}/pr`, EVAL_BRANCH);
  return entries
    .map((entry: ContentEntry) => PULL_FILE.exec(entry.name)?.[1])
    .filter((number: string | undefined): number is string => number !== undefined)
    .map(Number)
    .sort((a: number, b: number) => b - a);
}

export async function fetchEvalFailures(skill: string): Promise<string> {
  return (await fetchEvalFile(`results/${skill}/failures.md`)) ?? "";
}
