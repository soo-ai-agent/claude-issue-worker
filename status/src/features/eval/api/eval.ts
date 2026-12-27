// 엔진이 채점 결과를 쌓는 기록 브랜치(claude-eval)를 읽는다. 결과는 results/<스킬>/ 아래의 JSON 파일이다
import { queryOptions, skipToken } from "@tanstack/react-query";

import { removeRepeatedCommits } from "@/features/eval/utils/history";
import { getResultPath, getSourceParam } from "@/features/eval/utils/source";
import { api } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { fetchFolder, getContentsPath } from "@/lib/github/contents";
import type { EvalCase, EvalPoint, EvalSource, EvalSummary } from "@/features/eval/types";
import type { Repository } from "@/types/github";

export const EVAL_BRANCH = "claude-eval";
const DEFAULT_MARGIN = 0.1;
// 예: 「12.json」
const PULL_FILE = /^(\d+)\.json$/;

export async function runEval(workflow: string) {
  const repository = await api.get<Repository>("");
  await api.trigger(`/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, {
    ref: repository.default_branch,
  });
}

export function evalSkillsOptions() {
  return queryOptions({ queryKey: ["eval-skills"], queryFn: fetchEvalSkills });
}

async function fetchEvalSkills(): Promise<string[]> {
  const entries = await fetchFolder("results", EVAL_BRANCH);
  const folders = entries.filter((entry) => entry.type === "dir");
  return folders.map((folder) => folder.name);
}

export function evalHistoryOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-history", skill],
    queryFn: () => fetchEvalHistory(skill),
  });
}

async function fetchEvalHistory(skill: string): Promise<EvalPoint[]> {
  const text = await fetchEvalFile(`results/${skill}/history.json`);
  if (text === null) {
    return [];
  }
  const rawPoints: RawPoint[] = JSON.parse(text);
  return removeRepeatedCommits(rawPoints.map(makeEvalPoint));
}

export function evalPullsOptions(skill: string) {
  return queryOptions({
    queryKey: ["eval-pulls", skill],
    queryFn: () => fetchEvalPulls(skill),
  });
}

async function fetchEvalPulls(skill: string): Promise<number[]> {
  const entries = await fetchFolder(`results/${skill}/pr`, EVAL_BRANCH);
  const pullNumbers: number[] = [];
  for (const entry of entries) {
    const match = PULL_FILE.exec(entry.name);
    if (match !== null) {
      pullNumbers.push(Number(match[1]));
    }
  }
  return pullNumbers.sort((left, right) => right - left);
}

export function evalResultOptions(skill: string, source: EvalSource | null) {
  return queryOptions({
    queryKey: source === null ? ["eval-none"] : ["eval-result", skill, getSourceParam(source)],
    queryFn: source === null ? skipToken : () => fetchEvalResult(skill, source),
  });
}

async function fetchEvalResult(skill: string, source: EvalSource): Promise<EvalSummary | null> {
  const text = await fetchEvalFile(getResultPath(skill, source));
  return text === null ? null : makeEvalSummary(JSON.parse(text));
}

export async function fetchEvalFailures(skill: string): Promise<string> {
  const text = await fetchEvalFile(`results/${skill}/failures.md`);
  return text ?? "";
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

// 예전에 쌓인 결과 파일에는 나중에 생긴 지표가 없다. 처음부터 있던 것만 꼭 있다고 적는다
type RawPoint = Partial<EvalPoint> &
  Pick<
    EvalPoint,
    "sha" | "at" | "model" | "judgeModel" | "runs" | "costUsd" | "overall" | "criteria"
  >;
type RawCase = Partial<EvalCase> & Pick<EvalCase, "name" | "score" | "criteria" | "failures">;
type RawSummary = RawPoint & Partial<EvalSummary> & { skill: string; cases: RawCase[] };

// 아래 셋은 파일에 없는 값을 빈 값으로 채운다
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
    skill: raw.skill,
    pr: raw.pr ?? null,
    margin: raw.margin ?? DEFAULT_MARGIN,
    cases: raw.cases.map(makeEvalCase),
  };
}
