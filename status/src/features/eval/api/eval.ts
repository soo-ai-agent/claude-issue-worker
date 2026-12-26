import { queryOptions, skipToken } from "@tanstack/react-query";

import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { uniqueHistory } from "@/features/eval/utils/compare";
import { resultPathOf, sourceParamOf } from "@/features/eval/utils/source";
import { EVAL_BRANCH } from "@/features/eval/utils/workflow";
import { api } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { contentsPath, fetchFolder } from "@/lib/github/contents";
import type { ContentEntry } from "@/types/github/content-entry";
import type { Repository } from "@/types/github/repository";

/** 기본 브랜치에서 Eval 워크플로를 한 번 띄웁니다. 결과는 몇 분 뒤 기록 브랜치에 쌓입니다. */
export async function runEval(workflow: string): Promise<void> {
  const repository: Repository = await api.get<Repository>("");
  await api.trigger<{ ref: string }>(`/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, { ref: repository.default_branch });
}

// 결과 파일은 1MB 를 넘을 수 있다. JSON 응답은 그때 content 가 비어, 원문(raw)으로 받는다. 없으면 null.
// 404 는 실패가 아니라 「아직 결과가 없다」는 답이라 여기서 null 로 바꾼다. 다른 오류는 그대로 던진다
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
async function fetchEvalSkills(): Promise<readonly string[]> {
  const entries: readonly ContentEntry[] = await fetchFolder("results", EVAL_BRANCH);
  return entries.filter((entry: ContentEntry): boolean => entry.type === "dir").map((entry: ContentEntry): string => entry.name);
}

async function fetchEvalHistory(skill: string): Promise<readonly EvalPoint[]> {
  const text: string | null = await fetchEvalFile(`results/${skill}/history.json`);
  return text === null ? [] : uniqueHistory((JSON.parse(text) as RawPoint[]).map(pointOf));
}

/** 결과 하나입니다. 기본 브랜치 최신, 커밋, PR 의 결과를 읽습니다. 없으면 null 입니다. */
async function fetchEvalResult(skill: string, source: EvalSource): Promise<EvalSummary | null> {
  const text: string | null = await fetchEvalFile(resultPathOf(skill, source));
  return text === null ? null : summaryOf(JSON.parse(text));
}

/** 결과가 남은 PR 번호입니다. 최근 PR 이 먼저입니다. */
async function fetchEvalPulls(skill: string): Promise<readonly number[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`results/${skill}/pr`, EVAL_BRANCH);
  return entries
    .map((entry: ContentEntry): string | undefined => PULL_FILE.exec(entry.name)?.[1])
    .filter((number: string | undefined): number is string => number !== undefined)
    .map(Number)
    .sort((a: number, b: number): number => b - a);
}

export async function fetchEvalFailures(skill: string): Promise<string> {
  return (await fetchEvalFile(`results/${skill}/failures.md`)) ?? "";
}

/** 결과가 쌓인 스킬 목록 조회의 옵션입니다. */
export function evalSkillsOptions() {
  return queryOptions({ queryKey: ["eval-skills"], queryFn: fetchEvalSkills });
}

/** 스킬의 회차 기록 조회의 옵션입니다. */
export function evalHistoryOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-history", skill],
    queryFn: (): Promise<readonly EvalPoint[]> => fetchEvalHistory(skill),
  });
}

/** 스킬의 결과가 남은 PR 번호 조회의 옵션입니다. */
export function evalPullsOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-pulls", skill],
    queryFn: (): Promise<readonly number[]> => fetchEvalPulls(skill),
  });
}

/** 결과 하나 조회의 옵션입니다. 견줄 앞 결과가 없으면 source 를 null 로 주어 읽지 않아요. */
export function evalResultOptions(skill: string, source: EvalSource | null) {
  return queryOptions({
    queryKey: source === null ? ["eval-none"] : ["eval-result", skill, sourceParamOf(source)],
    queryFn: source === null ? skipToken : (): Promise<EvalSummary | null> => fetchEvalResult(skill, source),
  });
}
