const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { listProblems, makeFailureLog, makeReport, summarize } = require("./compare");

function result(passes) {
  return {
    startedAt: "2026-12-19T00:00:00Z",
    costUsd: 0.5,
    partial: false,
    aggregates: { overallScore: passes.filter(Boolean).length / passes.length },
    cases: [
      {
        name: "detect-comment",
        graders: [{ name: "detect-comment", config: { criteria: "주석을 지적하면 통과" } }],
        aggregates: { score: 0.5 },
        arms: {
          with: [
            {
              error: null,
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
                {
                  name: "tool-used",
                  passed: false,
                  scored: false,
                  explanation: "점수에 안 들어감",
                },
              ],
            },
          ],
        },
      },
    ],
  };
}

const ENV = { SKILL: "code-reviewer", MODEL: "sonnet", JUDGE_MODEL: "haiku", RUNS: "1" };
const OPTIONS = { margin: 0.1, minScore: 0 };

test("채점기 이름 앞부분으로 기준별 점수를 내고 점수 밖 채점기는 뺀다", () => {
  const summary = summarize(result([false, true, true]), ENV);
  assert.deepStrictEqual(summary.criteria, { detect: 0, evidence: 1, fp: 1 });
  assert.deepStrictEqual(summary.cases[0].failures, [
    {
      run: 1,
      grader: "detect-comment",
      explanation: "주석을 지적하지 않음",
      output: "## 판정: 통과",
      rubric: "주석을 지적하면 통과",
    },
  ]);
  assert.match(
    makeFailureLog(summary),
    /detect-comment.*주석을 지적하지 않음[\s\S]*채점 기준: 주석을 지적하면 통과[\s\S]*## 판정: 통과/,
  );
});

test("같은 조건에서 기준이 여유보다 많이 떨어지면 막는다", () => {
  const before = summarize(result([true, true, true]), ENV);
  const now = summarize(result([false, true, true]), ENV);
  assert.strictEqual(listProblems(now, before, OPTIONS).length, 1);
  assert.strictEqual(listProblems(before, now, OPTIONS).length, 0);
  assert.strictEqual(listProblems(now, null, OPTIONS).length, 0);

  // 딱 여유만큼 떨어진 것은 막지 않는다. 0.8 - 0.1 은 0.7 보다 조금 크다
  before.criteria.detect = 0.8;
  now.criteria.detect = 0.7;
  assert.strictEqual(listProblems(now, before, OPTIONS).length, 0);
});

test("조건이 다르면 견주지 않고 알리기만 한다", () => {
  const before = summarize(result([true, true, true]), { ...ENV, MODEL: "opus" });
  const now = summarize(result([false, true, true]), ENV);
  now.problems = listProblems(now, before, OPTIONS);
  assert.deepStrictEqual(now.problems, []);
  assert.match(makeReport(now, before), /조건이 달라/);
});

test("사례마다 채점기별 통과율, 채점 일관성, 첫 회차의 답을 남기고 묶음 지표를 낸다", () => {
  const casesDir = fs.mkdtempSync(path.join(os.tmpdir(), "eval-cases-"));
  fs.mkdirSync(path.join(casesDir, "detect-comment"));
  fs.writeFileSync(
    path.join(casesDir, "detect-comment", "prompt.md"),
    "---\ndescription: 주석을 짚는가\ntags: [주석, 탐지]\n---\n리뷰해 줘\n",
  );
  const input = result([true, true, true]);
  input.cases[0].graders.push({
    name: "evidence-location",
    type: "regex",
    config: { pattern: ":\\d+" },
  });
  input.cases[0].graders[0].type = "llm";
  const run = (passed, votes, seconds) => ({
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
  input.cases[0].arms.with = [
    run(true, [true, true, true], 10),
    run(false, [false, true, false], 30),
    run(true, [true, true, true], 20),
  ];
  input.cases.push({
    name: "fp-clean",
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
              judgeVotes: [true, true, true],
              evidence: "판정: 통과",
            },
          ],
        },
      ],
    },
  });

  const summary = summarize(input, {
    ...ENV,
    CASES_DIR: casesDir,
    MARGIN: "0.05",
    CLAUDE_PR_NUMBER: "12",
  });
  const [first, second] = summary.cases;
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
  assert.strictEqual(summary.pr, 12);
  assert.strictEqual(summary.margin, 0.05);
  assert.strictEqual(summary.gatePassRate, 6 / 7);
  assert.strictEqual(summary.allGatesPass, 0.5);
  assert.strictEqual(summary.judgeRepro, 3 / 4);
  assert.strictEqual(summary.latencyP50, 25);
  assert.ok(makeReport({ ...summary, problems: [] }, null).includes("detect-comment"));
});

test("PR 번호가 숫자가 아니면 남기지 않고, 지표를 낼 수 없으면 null 이다", () => {
  const summary = summarize(result([true, true, true]), { ...ENV, CLAUDE_PR_NUMBER: "../x" });
  assert.strictEqual(summary.pr, null);
  assert.strictEqual(summary.judgeRepro, null);
  assert.strictEqual(summary.latencyP50, null);
  assert.strictEqual(summary.cases[0].output, "## 판정: 통과");
});
