import type { ContentEntry } from "@/types/github/content-entry";
import type { Repository } from "@/types/github/repository";
import { queryOptions, skipToken } from "@tanstack/react-query";

import { removeRepeatedCommits } from "@/features/eval/utils/history";
import { getResultPath, getSourceParam } from "@/features/eval/utils/source";
import { api } from "@/lib/api-client";
import { getOrNull } from "@/lib/api-error";
import { getFolderEntries, getRawText } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import type { EvalSummary } from "@/features/eval/types/eval-summary";

export const EVAL_BRANCH: string = "claude-eval";
const DEFAULT_MARGIN: number = 0.1;
// 예: 「12.json」
const PULL_FILE: RegExp = /^(\d+)\.json$/;

export async function runEval(workflow: string): Promise<void> {
  const repository: Repository = await getRepository();
  await api.postOnly(`/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, {
    ref: repository.default_branch,
  });
}

export function evalSkillsOptions() {
  return queryOptions({ queryKey: ["eval-skills"], queryFn: getEvalSkills });
}

async function getEvalSkills(): Promise<string[]> {
  const entries: ContentEntry[] = await getFolderEntries("results", EVAL_BRANCH);
  const folders: ContentEntry[] = entries.filter((entry: ContentEntry): boolean => entry.type === "dir");
  return folders.map((folder: ContentEntry): string => folder.name);
}

export function evalHistoryOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-history", skill],
    queryFn: (): Promise<EvalPoint[]> => getEvalHistory(skill),
  });
}

async function getEvalHistory(skill: string): Promise<EvalPoint[]> {
  const text: string | null = await getEvalFile(`results/${skill}/history.json`);
  if (text === null) {
    return [];
  }
  const rawPoints: RawPoint[] = JSON.parse(text);
  return removeRepeatedCommits(rawPoints.map(makeEvalPoint));
}

export function evalPullsOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-pulls", skill],
    queryFn: (): Promise<number[]> => getEvalPulls(skill),
  });
}

async function getEvalPulls(skill: string): Promise<number[]> {
  const entries: ContentEntry[] = await getFolderEntries(`results/${skill}/pr`, EVAL_BRANCH);
  const pullNumbers: number[] = [];
  for (const entry of entries) {
    const match: RegExpExecArray | null = PULL_FILE.exec(entry.name);
    if (match !== null) {
      pullNumbers.push(Number(match[1]));
    }
  }
  return pullNumbers.sort((left: number, right: number): number => right - left);
}

export function evalResultOptions(skill: string, source: EvalSource | null) {
  return queryOptions({
    queryKey: source === null ? ["eval-none"] : ["eval-result", skill, getSourceParam(source)],
    queryFn: source === null ? skipToken : (): Promise<EvalSummary | null> => getEvalResult(skill, source),
  });
}

async function getEvalResult(skill: string, source: EvalSource): Promise<EvalSummary | null> {
  const text: string | null = await getEvalFile(getResultPath(skill, source));
  return text === null ? null : makeEvalSummary(JSON.parse(text));
}

export async function getEvalFailures(skill: string): Promise<string> {
  const text: string | null = await getEvalFile(`results/${skill}/failures.md`);
  return text ?? "";
}

function getEvalFile(path: string): Promise<string | null> {
  return getOrNull(getRawText(path, EVAL_BRANCH), [404]);
}

// 예전에 쌓인 결과 파일에는 나중에 생긴 지표가 없다
type RawPoint = Partial<EvalPoint> & Pick<EvalPoint, "sha" | "at" | "model" | "judgeModel" | "runs" | "costUsd" | "overall" | "criteria">;
type RawCase = Partial<EvalCase> & Pick<EvalCase, "name" | "criteria" | "failures">;
type RawSummary = RawPoint & Partial<EvalSummary> & { cases: RawCase[] };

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
  return {
    ...raw,
    description: raw.description ?? "",
    tags: raw.tags ?? [],
    allPassed: raw.allPassed ?? raw.failures.length === 0,
    graders: raw.graders ?? [],
    output: raw.output ?? "",
  };
}

function makeEvalSummary(raw: RawSummary): EvalSummary {
  return {
    ...makeEvalPoint(raw),
    margin: raw.margin ?? DEFAULT_MARGIN,
    cases: raw.cases.map(makeEvalCase),
  };
}
