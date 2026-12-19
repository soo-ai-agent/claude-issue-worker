// node --test eval/compare.test.js
const assert = require("node:assert");
const test = require("node:test");

const { failures, report, summarize } = require("./compare");

function result(passes) {
  return {
    startedAt: "2026-12-19T00:00:00Z",
    costUsd: 0.5,
    partial: false,
    aggregates: { overallScore: passes.filter(Boolean).length / passes.length },
    cases: [{
      name: "detect-comment",
      graders: [{ name: "detect-comment", config: { criteria: "주석을 지적하면 통과" } }],
      aggregates: { score: 0.5 },
      arms: { with: [{ error: null, graders: [
        { name: "detect-comment", passed: passes[0], scored: true, explanation: "주석을 지적하지 않음", evidence: "## 판정: 통과" },
        { name: "evidence-location", passed: passes[1], scored: true, explanation: "" },
        { name: "fp-no-findings", passed: passes[2], scored: true, explanation: "" },
        { name: "tool-used", passed: false, scored: false, explanation: "점수에 안 들어감" },
      ] }] },
    }],
  };
}

const ENV = { SKILL: "code-reviewer", MODEL: "sonnet", JUDGE_MODEL: "haiku", RUNS: "1" };
const OPTIONS = { margin: 0.1, minScore: 0 };

test("채점기 이름 앞부분으로 기준별 점수를 내고 점수 밖 채점기는 뺀다", () => {
  const summary = summarize(result([false, true, true]), ENV);
  assert.deepStrictEqual(summary.criteria, { detect: 0, evidence: 1, fp: 1 });
  assert.deepStrictEqual(summary.cases[0].failures, [
    { run: 1, grader: "detect-comment", explanation: "주석을 지적하지 않음", output: "## 판정: 통과", rubric: "주석을 지적하면 통과" },
  ]);
  assert.match(failures(summary), /detect-comment.*주석을 지적하지 않음[\s\S]*채점 기준: 주석을 지적하면 통과[\s\S]*## 판정: 통과/);
});

test("같은 조건에서 기준이 여유보다 많이 떨어지면 막는다", () => {
  const before = summarize(result([true, true, true]), ENV);
  const now = summarize(result([false, true, true]), ENV);
  assert.strictEqual(report(now, before, OPTIONS).problems.length, 1);
  assert.strictEqual(report(before, now, OPTIONS).problems.length, 0);
  assert.strictEqual(report(now, null, OPTIONS).problems.length, 0);
});

test("조건이 다르면 견주지 않고 알리기만 한다", () => {
  const before = summarize(result([true, true, true]), { ...ENV, MODEL: "opus" });
  const now = summarize(result([false, true, true]), ENV);
  const { text, problems } = report(now, before, OPTIONS);
  assert.strictEqual(problems.length, 0);
  assert.match(text, /조건이 달라/);
});
