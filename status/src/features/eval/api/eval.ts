import type { ContentEntry, Repository } from "@/types/github";
import { queryOptions, skipToken } from "@tanstack/react-query";

import { CRITERIA, getAverage } from "@/features/eval/utils/compare";
import { removeRepeatedCommits } from "@/features/eval/utils/history";
import { getResultPath, getSourceLabel, getSourceParam } from "@/features/eval/utils/source";
import { api } from "@/lib/api-client";
import { getOrNull } from "@/lib/api-error";
import { getFolderEntries, getRawText } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import { KpiKey, Verdict } from "@/features/eval/types";
import type { CriterionScores, EvalCase, EvalGrader, EvalMetrics, EvalPoint, EvalResult, EvalSource, EvalSummary } from "@/features/eval/types";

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
  const text: string = await getEvalFile(`results/${skill}/history.json`);
  if (text === "") {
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
    queryFn: source === null ? skipToken : (): Promise<EvalResult | null> => getEvalResult(skill, source),
  });
}

async function getEvalResult(skill: string, source: EvalSource): Promise<EvalResult | null> {
  const text: string = await getEvalFile(getResultPath(skill, source));
  if (text === "") {
    return null;
  }
  const summary: EvalSummary = makeEvalSummary(JSON.parse(text));
  return { source, label: getSourceLabel(source, summary.sha), summary };
}

export function getEvalFailures(skill: string): Promise<string> {
  return getEvalFile(`results/${skill}/failures.md`);
}

async function getEvalFile(path: string): Promise<string> {
  const text: string | null = await getOrNull(getRawText(path, EVAL_BRANCH), [404]);
  return text ?? "";
}

// 예전에 쌓인 결과에는 나중에 생긴 지표가 없고, 잴 것이 없던 지표는 null 이다
type LaterMetric = Exclude<KpiKey, KpiKey.CRITERION_SCORE | KpiKey.COST>;

const LATER_METRICS: LaterMetric[] = [KpiKey.ALL_GATES_PASS, KpiKey.GATE_PASS_RATE, KpiKey.JUDGE_REPRO, KpiKey.LATENCY];

interface RawPoint extends Partial<Record<LaterMetric, number | null>> {
  sha: string;
  at: string;
  model: string;
  judgeModel: string;
  runs: number;
  costUsd: number;
  overall: number;
  criteria: Record<string, number>;
  partial?: boolean;
}

interface RawSummary extends RawPoint {
  margin?: number;
  problems?: string[];
  cases: RawCase[];
}

interface RawCase {
  name: string;
  criteria: Record<string, number>;
  failures: RawFailure[];
  description?: string;
  tags?: string[];
  allPassed?: boolean;
  graders?: EvalGrader[];
  output?: string;
}

interface RawFailure {
  grader: string;
}

function makeEvalPoint(raw: RawPoint): EvalPoint {
  const criteria: CriterionScores = readCriteria(raw.criteria);
  return {
    sha: raw.sha,
    at: raw.at,
    model: raw.model,
    judgeModel: raw.judgeModel,
    runs: raw.runs,
    overall: raw.overall,
    criteria,
    metrics: readMetrics(raw, Object.values(criteria)),
    isPartial: raw.partial ?? false,
  };
}

function readCriteria(rawScores: Record<string, number>): CriterionScores {
  const scores: CriterionScores = {};
  for (const criterion of CRITERIA) {
    if (criterion in rawScores) {
      scores[criterion] = rawScores[criterion];
    }
  }
  return scores;
}

function readMetrics(raw: RawPoint, criterionScores: number[]): EvalMetrics {
  const metrics: EvalMetrics = { [KpiKey.COST]: raw.costUsd };
  for (const key of LATER_METRICS) {
    const value: number | null = raw[key] ?? null;
    if (value !== null) {
      metrics[key] = value;
    }
  }
  if (criterionScores.length > 0) {
    metrics[KpiKey.CRITERION_SCORE] = getAverage(criterionScores);
  }
  return metrics;
}

function makeEvalCase(raw: RawCase): EvalCase {
  const hasFailure: boolean = raw.failures.length > 0;
  return {
    name: raw.name,
    description: raw.description ?? "",
    tags: raw.tags ?? [],
    criteria: readCriteria(raw.criteria),
    isAllPassed: raw.allPassed ?? !hasFailure,
    graders: raw.graders ?? [],
    output: raw.output ?? "",
    hasFailure,
  };
}

function makeEvalSummary(raw: RawSummary): EvalSummary {
  return {
    ...makeEvalPoint(raw),
    margin: raw.margin ?? DEFAULT_MARGIN,
    verdict: readVerdict(raw),
    problems: raw.problems ?? [],
    cases: raw.cases.map(makeEvalCase),
  };
}

function readVerdict({ problems }: RawSummary): Verdict {
  if (problems === undefined) {
    return Verdict.UNKNOWN;
  }
  return problems.length === 0 ? Verdict.PASSED : Verdict.BLOCKED;
}
