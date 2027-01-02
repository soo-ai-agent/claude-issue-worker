import fs from "node:fs";
import { listProblems, makeFailureLog, makeReport } from "./compare/report.ts";
import { summarize } from "./compare/summary.ts";
import type { EvalResult } from "./compare/summary.ts";
import type { Baseline, Scores, Summary } from "./types.ts";

const USAGE: string = `쓰기:
  node compare.ts summary <채점 결과> <앞선 요약>
  node compare.ts report <요약> <앞선 요약>
  node compare.ts failures <요약>`;

const [command, path, baselinePath]: string[] = process.argv.slice(2);
if (command === "summary") {
  printSummary(path, baselinePath);
} else if (command === "report") {
  printReport(path, baselinePath);
} else if (command === "failures") {
  process.stdout.write(makeFailureLog(readSummary(path)));
} else {
  throw new Error(USAGE);
}

function printSummary(resultPath: string, baselinePath: string): void {
  const result: EvalResult = JSON.parse(fs.readFileSync(resultPath, "utf8"));
  const scores: Scores = summarize(result, {
    skill: readEnv("SKILL"),
    sha: readEnv("SHA"),
    pullNumber: readEnv("CLAUDE_PR_NUMBER"),
    casesDir: readEnv("CASES_DIR"),
    model: readEnv("MODEL"),
    judgeModel: readEnv("JUDGE_MODEL"),
    runs: Number(readEnv("RUNS")),
    margin: Number(readEnv("MARGIN")),
  });
  const minScore: number = Number(readEnv("MIN_SCORE"));
  const summary: Summary = { ...scores, problems: listProblems(scores, readBaseline(baselinePath), minScore) };
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

function printReport(summaryPath: string, baselinePath: string): void {
  const summary: Summary = readSummary(summaryPath);
  process.stdout.write(makeReport(summary, readBaseline(baselinePath)));
  process.exitCode = summary.problems.length === 0 ? 0 : 1;
}

function readSummary(path: string): Summary {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

// 견줄 앞선 결과가 없으면 eval/eval 이 빈 파일을 넘긴다
function readBaseline(path: string): Baseline | null {
  const text: string = fs.readFileSync(path, "utf8");
  return text === "" ? null : JSON.parse(text);
}

function readEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (value === undefined) {
    throw new Error(`환경 변수 ${name} 가 없어요. eval/eval 이 export 해야 해요`);
  }
  return value;
}
