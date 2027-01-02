import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { listProblems, makeFailureLog, makeReport } from "./compare/report.ts";
import { summarize } from "./compare/summary.ts";
import type { EvalResult, EvalSettings, RunResult } from "./compare/summary.ts";
import type { CaseSummary, Scores, Summary } from "./types.ts";

const SETTINGS: EvalSettings = {
  skill: "code-reviewer",
  sha: "abc",
  pullNumber: "",
  casesDir: "/사례가-없는-폴더",
  model: "sonnet",
  judgeModel: "haiku",
  runs: 1,
  margin: 0.1,
};

type Passes = [detect: boolean, evidence: boolean, falsePositive: boolean];

function makeResult(passes: Passes): EvalResult {
  return {
    startedAt: "2026-12-19T00:00:00Z",
    costUsd: 0.5,
    partial: false,
    aggregates: { overallScore: passes.filter(Boolean).length / passes.length },
    cases: [
      {
        name: "detect-comment",
        promptMarkdown: "리뷰해 줘",
        graders: [
          { name: "detect-comment", type: "llm", config: { criteria: "주석을 지적하면 통과" } },
          { name: "evidence-location", type: "regex", config: { pattern: ":\\d+" } },
          { name: "fp-no-findings", type: "regex", config: { pattern: "통과" } },
          { name: "tool-used", type: "tool_used", config: {} },
        ],
        aggregates: { score: 0.5 },
        arms: {
          with: [
            {
              error: null,
              durationSeconds: 20,
              graders: [
                {
                  name: "detect-comment",
                  passed: passes[0],
                  scored: true,
                  explanation: "주석을 지적하지 않음",
                  evidence: "## 판정: 통과",
                },
                { name: "evidence-location", passed: passes[1], scored: true, explanation: "" },
                { name: "fp-no-findings", passed: passes[2], scored: true, explanation: "" },
                { name: "tool-used", passed: false, scored: false, explanation: "점수에 안 들어감" },
              ],
            },
          ],
        },
      },
    ],
  };
}

test("채점기 이름 앞부분으로 기준별 점수를 내고 점수 밖 채점기는 뺀다", (): void => {
  const scores: Scores = summarize(makeResult([false, true, true]), SETTINGS);
  assert.deepStrictEqual(scores.criteria, { detect: 0, evidence: 1, fp: 1 });
  assert.deepStrictEqual(scores.cases[0].failures, [
    {
      run: 1,
      grader: "detect-comment",
      explanation: "주석을 지적하지 않음",
      output: "## 판정: 통과",
      rubric: "주석을 지적하면 통과",
    },
  ]);
  assert.match(
    makeFailureLog({ ...scores, problems: [] }),
    /detect-comment.*주석을 지적하지 않음[\s\S]*채점 기준: 주석을 지적하면 통과[\s\S]*## 판정: 통과/,
  );
});

test("같은 조건에서 기준이 여유보다 많이 떨어지면 막는다", (): void => {
  const before: Scores = summarize(makeResult([true, true, true]), SETTINGS);
  const now: Scores = summarize(makeResult([false, true, true]), SETTINGS);
  assert.strictEqual(listProblems(now, before, 0).length, 1);
  assert.strictEqual(listProblems(before, now, 0).length, 0);
  assert.strictEqual(listProblems(now, null, 0).length, 0);

  // 0.8 - 0.1 은 0.7 보다 조금 크다
  before.criteria.detect = 0.8;
  now.criteria.detect = 0.7;
  assert.strictEqual(listProblems(now, before, 0).length, 0);
});

test("조건이 다르면 견주지 않고 알리기만 한다", (): void => {
  const before: Scores = summarize(makeResult([true, true, true]), { ...SETTINGS, model: "opus" });
  const now: Scores = summarize(makeResult([false, true, true]), SETTINGS);
  const problems: string[] = listProblems(now, before, 0);
  assert.deepStrictEqual(problems, []);
  assert.match(makeReport({ ...now, problems: problems }, before), /조건이 달라/);
});

test("앞선 결과에 없던 기준과 사례는 이전 점수를 - 로 적는다", (): void => {
  const scores: Scores = summarize(makeResult([true, true, true]), SETTINGS);
  const now: Summary = { ...scores, problems: [] };
  const report: string = makeReport(now, { ...scores, overall: 0.5, criteria: { detect: 0.5 }, cases: [] });
  assert.ok(report.includes("| 결함 탐지 | 50% | 100% | +50%p |"));
  assert.ok(report.includes("| 오탐 없음 | - | 100% |  |"));
  assert.ok(report.includes("| **전체** | 50% | **100%** | +50%p |"));
  assert.ok(report.includes("| detect-comment | - | 50% | 없음 |"));
  assert.ok(makeReport(now, null).includes("| **전체** | - | **100%** |  |"));
});

test("사례마다 채점기별 통과율, 채점 일관성, 첫 회차의 답을 남기고 묶음 지표를 낸다", (): void => {
  const casesDir: string = fs.mkdtempSync(path.join(os.tmpdir(), "eval-cases-"));
  fs.mkdirSync(path.join(casesDir, "detect-comment"));
  fs.writeFileSync(
    path.join(casesDir, "detect-comment", "prompt.md"),
    "---\ndescription: 주석을 짚는가\ntags: [주석, 탐지]\n---\n리뷰해 줘\n",
  );
  const makeRun = (passed: boolean, votes: boolean[], seconds: number): RunResult => ({
    error: null,
    durationSeconds: seconds,
    graders: [
      {
        name: "detect-comment",
        passed: passed,
        scored: true,
        explanation: passed ? "ok" : "못 짚음",
        judgeVotes: votes,
        evidence: `답 ${seconds}`,
      },
      { name: "evidence-location", passed: true, scored: true, explanation: "" },
    ],
  });
  const result: EvalResult = makeResult([true, true, true]);
  result.cases[0].arms.with = [
    makeRun(true, [true, true, true], 10),
    makeRun(false, [false, true, false], 30),
    makeRun(true, [true, true, true], 20),
  ];
  result.cases.push({
    name: "fp-clean",
    promptMarkdown: "리뷰해 줘",
    graders: [{ name: "fp-verdict", type: "llm", config: { criteria: "통과라고 적으면 통과" } }],
    aggregates: { score: 1 },
    arms: {
      with: [
        {
          error: null,
          durationSeconds: 40,
          graders: [
            {
              name: "fp-verdict",
              passed: true,
              scored: true,
              explanation: "ok",
              judgeVotes: [true, true, true],
              evidence: "판정: 통과",
            },
          ],
        },
      ],
    },
  });

  const scores: Scores = summarize(result, { ...SETTINGS, casesDir: casesDir, margin: 0.05, pullNumber: "12" });
  const [first, second]: CaseSummary[] = scores.cases;
  assert.strictEqual(first.description, "주석을 짚는가");
  assert.deepStrictEqual(first.tags, ["주석", "탐지"]);
  assert.strictEqual(first.output, "답 10");
  assert.strictEqual(first.allPassed, false);
  assert.deepStrictEqual(first.graders[0], {
    name: "detect-comment",
    type: "llm",
    criterion: "detect",
    passRate: 2 / 3,
    runs: 3,
    judged: 3,
    unanimous: 2,
    explanation: "못 짚음",
    rubric: "주석을 지적하면 통과",
  });
  assert.strictEqual(first.graders[1].type, "regex");
  assert.strictEqual(first.graders[1].judged, 0);
  assert.strictEqual(second.output, "판정: 통과");
  assert.deepStrictEqual(second.tags, []);
  assert.strictEqual(second.allPassed, true);
  assert.strictEqual(scores.pr, 12);
  assert.strictEqual(scores.margin, 0.05);
  assert.strictEqual(scores.gatePassRate, 6 / 7);
  assert.strictEqual(scores.allGatesPass, 0.5);
  assert.strictEqual(scores.judgeRepro, 3 / 4);
  assert.strictEqual(scores.latencyP50, 25);
  assert.ok(makeReport({ ...scores, problems: [] }, null).includes("detect-comment"));
  fs.rmSync(casesDir, { recursive: true });
});

test("PR 번호가 숫자가 아니면 남기지 않고, 모델 채점기가 없으면 일관성은 null 이다", (): void => {
  const scores: Scores = summarize(makeResult([true, true, true]), { ...SETTINGS, pullNumber: "../x" });
  assert.strictEqual(scores.pr, null);
  assert.strictEqual(scores.judgeRepro, null);
  assert.strictEqual(scores.cases[0].output, "## 판정: 통과");
});

test("인증에 실패해 채점한 것이 없으면 실패한 사례로 세고 통과율은 null 이다", (): void => {
  const result: EvalResult = makeResult([true, true, true]);
  result.cases[0].arms.with = [{ error: "exit 1: Invalid API key", durationSeconds: 1, graders: [] }];
  const scores: Scores = summarize(result, SETTINGS);
  assert.strictEqual(scores.cases[0].allPassed, false);
  assert.strictEqual(scores.cases[0].failures[0].grader, "실행");
  assert.strictEqual(scores.allGatesPass, 0);
  assert.strictEqual(scores.gatePassRate, null);
});

test("비용 한도로 사례를 하나도 못 돌리면 잴 수 없는 지표는 null 이다", (): void => {
  const scores: Scores = summarize({ ...makeResult([true, true, true]), partial: true, cases: [] }, SETTINGS);
  assert.strictEqual(scores.gatePassRate, null);
  assert.strictEqual(scores.allGatesPass, null);
  assert.strictEqual(scores.judgeRepro, null);
  assert.strictEqual(scores.latencyP50, null);
});
