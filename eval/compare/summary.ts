import fs from "node:fs";
import type { CaseSummary, Failure, GraderSummary, Scores } from "../types.ts";

const OUTPUT_MAX_LENGTH: number = 4000;
const EXPLANATION_MAX_LENGTH: number = 1000;
const FRONTMATTER: RegExp = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/; // "---\ntags: [주석, 탐지]\n---"
const LIST_BRACKETS: RegExp = /^\[|\]$/g; // "[주석, 탐지]" 의 양끝 괄호
const ONLY_DIGITS: RegExp = /^\d+$/; // "12"

export interface EvalSettings {
  skill: string;
  sha: string;
  pullNumber: string;
  casesDir: string;
  model: string;
  judgeModel: string;
  runs: number;
  margin: number;
}

// claude plugin eval --json 이 쓰는 파일의 모양
export interface EvalResult {
  startedAt: string;
  costUsd: number;
  partial: boolean;
  aggregates: { overallScore: number };
  cases: CaseResult[];
}

interface CaseResult {
  name: string;
  promptMarkdown: string;
  graders: GraderDefinition[];
  arms: { with: RunResult[] };
  aggregates: { score: number };
}

interface GraderDefinition {
  name: string;
  type: string;
  config: { criteria?: string; pattern?: string };
}

export interface RunResult {
  error: string | null;
  durationSeconds: number;
  graders: GraderResult[];
}

interface GraderResult {
  name: string;
  passed: boolean;
  scored: boolean;
  explanation: string;
  judgeVotes?: boolean[];
  evidence?: string;
}

interface TestCase {
  name: string;
  prompt: string;
  score: number;
  runs: Run[];
}

interface Run {
  error: string;
  seconds: number;
  graders: Grader[];
}

interface Grader {
  name: string;
  type: string;
  criterion: string;
  rubric: string;
  passed: boolean;
  explanation: string;
  judgeVotes: boolean[];
  output: string;
}

export function summarize(result: EvalResult, settings: EvalSettings): Scores {
  const testCases: TestCase[] = result.cases.map(readTestCase);
  const cases: CaseSummary[] = testCases.map(
    (testCase: TestCase): CaseSummary => summarizeCase(testCase, settings.casesDir),
  );
  const casePasses: boolean[] = cases.map((testCase: CaseSummary): boolean => testCase.allPassed);
  const runs: Run[] = testCases.flatMap((testCase: TestCase): Run[] => testCase.runs);
  const graders: Grader[] = listGraders(runs);
  const seconds: number[] = runs.map((run: Run): number => run.seconds);
  return {
    skill: settings.skill,
    sha: settings.sha,
    pr: getPullNumber(settings.pullNumber),
    at: result.startedAt,
    model: settings.model,
    judgeModel: settings.judgeModel,
    runs: settings.runs,
    margin: settings.margin,
    costUsd: result.costUsd,
    partial: result.partial,
    overall: result.aggregates.overallScore,
    criteria: getCriteriaScores(graders),
    gatePassRate: measureOrNull(graders.map(isPassed), getRate),
    allGatesPass: measureOrNull(casePasses, getRate),
    judgeRepro: measureOrNull(graders.filter(isJudged).map(isUnanimous), getRate),
    latencyP50: measureOrNull(seconds, getMedian),
    cases: cases,
  };
}

function readTestCase(result: CaseResult): TestCase {
  const definitions: Record<string, GraderDefinition> = Object.fromEntries(
    result.graders.map((definition: GraderDefinition): [string, GraderDefinition] => [definition.name, definition]),
  );
  return {
    name: result.name,
    prompt: result.promptMarkdown,
    score: result.aggregates.score,
    runs: result.arms.with.map((run: RunResult): Run => readRun(run, definitions)),
  };
}

function readRun(result: RunResult, definitions: Record<string, GraderDefinition>): Run {
  const scored: GraderResult[] = result.graders.filter((grader: GraderResult): boolean => grader.scored);
  return {
    error: result.error ?? "",
    seconds: result.durationSeconds,
    graders: scored.map((grader: GraderResult): Grader => readGrader(grader, definitions[grader.name])),
  };
}

// 모델이 채점한 것에만 judgeVotes 와 evidence 가 있다
function readGrader(result: GraderResult, { type, config }: GraderDefinition): Grader {
  return {
    name: result.name,
    type: type,
    criterion: result.name.split("-")[0],
    rubric: config.criteria ?? config.pattern ?? "",
    passed: result.passed,
    explanation: result.explanation,
    judgeVotes: result.judgeVotes ?? [],
    output: (result.evidence ?? "").slice(0, OUTPUT_MAX_LENGTH),
  };
}

function listGraders(runs: Run[]): Grader[] {
  return runs.flatMap((run: Run): Grader[] => run.graders);
}

function summarizeCase(testCase: TestCase, casesDir: string): CaseSummary {
  const { name, prompt, score, runs }: TestCase = testCase;
  const graders: Grader[] = listGraders(runs);
  const gradersByName: Map<string, Grader[]> = Map.groupBy(graders, (grader: Grader): string => grader.name);
  const failures: Failure[] = runs.flatMap((run: Run, index: number): Failure[] => listFailures(run, index + 1));
  return {
    name: name,
    ...readCaseLabels(`${casesDir}/${name}/prompt.md`),
    prompt: prompt,
    score: score,
    criteria: getCriteriaScores(graders),
    allPassed: failures.length === 0,
    graders: [...gradersByName.values()].map(summarizeGrader),
    output: getFirstOutput(runs[0]),
    failures: failures,
  };
}

// 사례는 prompt.md 대신 case.yaml 로도 쓸 수 있다
function readCaseLabels(promptPath: string): Pick<CaseSummary, "description" | "tags"> {
  const frontmatter: string = fs.existsSync(promptPath) ? readFrontmatter(promptPath) : "";
  const tagText: string = readField(frontmatter, "tags").replace(LIST_BRACKETS, "");
  const tags: string[] = tagText.split(",").map((tag: string): string => tag.trim());
  return {
    description: readField(frontmatter, "description"),
    tags: tags.filter((tag: string): boolean => tag !== ""),
  };
}

function readFrontmatter(path: string): string {
  const match: RegExpExecArray | null = FRONTMATTER.exec(fs.readFileSync(path, "utf8"));
  return match === null ? "" : match[1];
}

function readField(frontmatter: string, name: string): string {
  const fieldLine: RegExp = new RegExp(`^${name}:\\s*(.*)$`, "m"); // "description: 주석을 짚는가"
  const match: RegExpExecArray | null = fieldLine.exec(frontmatter);
  return match === null ? "" : match[1].trim();
}

function getCriteriaScores(graders: Grader[]): Record<string, number> {
  const groups: Map<string, Grader[]> = Map.groupBy(graders, (grader: Grader): string => grader.criterion);
  const scores: Record<string, number> = {};
  for (const [criterion, results] of groups) {
    scores[criterion] = getRate(results.map(isPassed));
  }
  return scores;
}

function summarizeGrader(results: Grader[]): GraderSummary {
  const judged: Grader[] = results.filter(isJudged);
  const shown: Grader = results.find((grader: Grader): boolean => !grader.passed) ?? results[0];
  return {
    name: shown.name,
    type: shown.type,
    criterion: shown.criterion,
    passRate: getRate(results.map(isPassed)),
    runs: results.length,
    judged: judged.length,
    unanimous: judged.filter(isUnanimous).length,
    explanation: shown.explanation.slice(0, EXPLANATION_MAX_LENGTH),
    rubric: shown.rubric,
  };
}

function listFailures(run: Run, runNumber: number): Failure[] {
  const failures: Failure[] = [];
  if (run.error !== "") {
    failures.push({ run: runNumber, grader: "실행", explanation: run.error, output: "", rubric: "" });
  }
  for (const { name, passed, explanation, output, rubric } of run.graders) {
    if (!passed) {
      failures.push({ run: runNumber, grader: name, explanation: explanation, output: output, rubric: rubric });
    }
  }
  return failures;
}

function getFirstOutput(run: Run): string {
  const outputs: string[] = run.graders.map((grader: Grader): string => grader.output);
  return outputs.find((output: string): boolean => output !== "") ?? "";
}

function getPullNumber(text: string): number | null {
  return ONLY_DIGITS.test(text) ? Number(text) : null;
}

// 잴 것이 없었던 것을 「모두 실패」인 0 과 가르려고 null 로 저장한다
function measureOrNull<T>(values: T[], measure: (values: T[]) => number): number | null {
  return values.length === 0 ? null : measure(values);
}

function getRate(results: boolean[]): number {
  return results.filter(Boolean).length / results.length;
}

function isPassed(grader: Grader): boolean {
  return grader.passed;
}

function isJudged(grader: Grader): boolean {
  return grader.judgeVotes.length > 0;
}

function isUnanimous(grader: Grader): boolean {
  return new Set(grader.judgeVotes).size === 1;
}

function getMedian(numbers: number[]): number {
  const sorted: number[] = numbers.toSorted((left: number, right: number): number => left - right);
  const middle: number = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return (sorted[middle - 1] + sorted[middle]) / 2;
}
