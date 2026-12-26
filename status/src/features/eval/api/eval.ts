import { queryOptions, skipToken } from "@tanstack/react-query";

import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { removeRepeatedCommits } from "@/features/eval/utils/compare";
import { getResultPath, getSourceParam } from "@/features/eval/utils/source";
import { EVAL_BRANCH } from "@/features/eval/utils/workflow";
import { api } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { getContentsPath, fetchFolder } from "@/lib/github/contents";
import type { ContentEntry } from "@/types/github/content-entry";
import type { Repository } from "@/types/github/repository";

export async function runEval(workflow: string): Promise<void> {
  const repository: Repository = await api.get<Repository>("");
  await api.trigger<{ ref: string }>(`/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, { ref: repository.default_branch });
}

// 1MB 를 넘는 파일은 JSON 응답의 content 가 비어 있어 원문(raw)으로 받는다
async function fetchEvalFile(path: string): Promise<string | null> {
  try {
    return await api.getText(getContentsPath(path, EVAL_BRANCH), "application/vnd.github.raw");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

const DEFAULT_MARGIN: number = 0.1;
const PULL_FILE: RegExp = /^(\d+)\.json$/;

type RawPoint = Partial<EvalPoint> & Pick<EvalPoint, "sha" | "at" | "model" | "judgeModel" | "runs" | "costUsd" | "overall" | "criteria">;
type RawCase = Partial<EvalCase> & Pick<EvalCase, "name" | "score" | "criteria" | "failures">;
type RawSummary = RawPoint & Partial<EvalSummary> & { readonly skill: string; readonly cases: readonly RawCase[] };

// 예전에 쌓인 결과 파일에는 나중에 생긴 지표가 없어 빈 값을 채운다
function makeEvalPoint(raw: RawPoint): EvalPoint {
  return {
    ...raw,
    gatePassRate: raw.gatePassRate ?? null,
    allGatesPass: raw.allGatesPass ?? null,
    judgeRepro: raw.judgeRepro ?? null,
    latencyP50: raw.latencyP50 ?? null,
    partial: raw.partial ?? false,
  };
}

function makeEvalCase(raw: RawCase): EvalCase {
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

function makeEvalSummary(raw: RawSummary): EvalSummary {
  return {
    ...makeEvalPoint(raw),
    skill: raw.skill,
    pr: raw.pr ?? null,
    margin: raw.margin ?? DEFAULT_MARGIN,
    cases: raw.cases.map(makeEvalCase),
  };
}

async function fetchEvalSkills(): Promise<readonly string[]> {
  const entries: readonly ContentEntry[] = await fetchFolder("results", EVAL_BRANCH);
  return entries.filter((entry: ContentEntry): boolean => entry.type === "dir").map((entry: ContentEntry): string => entry.name);
}

async function fetchEvalHistory(skill: string): Promise<readonly EvalPoint[]> {
  const text: string | null = await fetchEvalFile(`results/${skill}/history.json`);
  return text === null ? [] : removeRepeatedCommits((JSON.parse(text) as RawPoint[]).map(makeEvalPoint));
}

async function fetchEvalResult(skill: string, source: EvalSource): Promise<EvalSummary | null> {
  const text: string | null = await fetchEvalFile(getResultPath(skill, source));
  return text === null ? null : makeEvalSummary(JSON.parse(text));
}

async function fetchEvalPulls(skill: string): Promise<readonly number[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`results/${skill}/pr`, EVAL_BRANCH);
  return entries
    .map((entry: ContentEntry): string | undefined => PULL_FILE.exec(entry.name)?.[1])
    .filter((number: string | undefined): number is string => number !== undefined)
    .map(Number)
    .sort((left: number, right: number): number => right - left);
}

export async function fetchEvalFailures(skill: string): Promise<string> {
  return (await fetchEvalFile(`results/${skill}/failures.md`)) ?? "";
}

export function evalSkillsOptions() {
  return queryOptions({ queryKey: ["eval-skills"], queryFn: fetchEvalSkills });
}

export function evalHistoryOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-history", skill],
    queryFn: (): Promise<readonly EvalPoint[]> => fetchEvalHistory(skill),
  });
}

export function evalPullsOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-pulls", skill],
    queryFn: (): Promise<readonly number[]> => fetchEvalPulls(skill),
  });
}

export function evalResultOptions(skill: string, source: EvalSource | null) {
  return queryOptions({
    queryKey: source === null ? ["eval-none"] : ["eval-result", skill, getSourceParam(source)],
    queryFn: source === null ? skipToken : (): Promise<EvalSummary | null> => fetchEvalResult(skill, source),
  });
}
