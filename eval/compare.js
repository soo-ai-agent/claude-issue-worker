const fs = require("fs");

const CRITERIA = { detect: "결함 탐지", fp: "오탐 없음", evidence: "근거 정확성" };
const OUTPUT_MAX_LENGTH = 4000;
const EXPLANATION_MAX_LENGTH = 1000;
const FRONTMATTER_LINE = /^---\s*$/m;
const LIST_BRACKETS = /^\[|\]$/g;

function getCriterion(graderName) {
  return graderName.split("-")[0];
}

function getRate(items, isCounted) {
  return items.length === 0 ? null : items.filter(isCounted).length / items.length;
}

function getMedian(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  const sorted = [...numbers].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function groupBy(items, getKey) {
  const groups = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }
  return groups;
}

function isPassed(grader) {
  return Boolean(grader.passed);
}

function hasManyVotes(grader) {
  return Array.isArray(grader.judgeVotes) && grader.judgeVotes.length > 1;
}

function isUnanimous(grader) {
  return grader.judgeVotes.every((vote) => vote === grader.judgeVotes[0]);
}

function listScoredGraders(run) {
  return (run.graders ?? []).filter((grader) => grader.scored !== false);
}

function readFrontmatter(casesDir, caseName) {
  const path = `${casesDir}/${caseName}/prompt.md`;
  const text = casesDir && fs.existsSync(path) ? fs.readFileSync(path, "utf8") : "";
  const head = text.startsWith("---") ? text.split(FRONTMATTER_LINE)[1] ?? "" : "";
  const readField = (name) => (head.match(new RegExp(`^${name}:\\s*(.*)$`, "m"))?.[1] ?? "").trim();
  const tags = readField("tags").replace(LIST_BRACKETS, "").split(",").map((tag) => tag.trim()).filter(Boolean);
  return { description: readField("description"), tags: tags };
}

function getCriteriaScores(graders) {
  const groups = groupBy(graders, (grader) => getCriterion(grader.name));
  return Object.fromEntries([...groups].map(([criterion, results]) => [criterion, getRate(results, isPassed)]));
}

function summarizeGraders(testCase, runs, rubrics) {
  const types = Object.fromEntries((testCase.graders ?? []).map((grader) => [grader.name, grader.type ?? ""]));
  const groups = groupBy(runs.flatMap(listScoredGraders), (grader) => grader.name);
  return [...groups].map(([name, results]) => {
    const judged = results.filter(hasManyVotes);
    const shown = results.find((grader) => !grader.passed) ?? results[0];
    return {
      name: name,
      type: types[name] ?? "",
      criterion: getCriterion(name),
      passRate: getRate(results, isPassed),
      runs: results.length,
      judged: judged.length,
      unanimous: judged.filter(isUnanimous).length,
      explanation: String(shown.explanation ?? "").slice(0, EXPLANATION_MAX_LENGTH),
      rubric: rubrics[name] ?? "",
    };
  });
}

function listRunFailures(run, runNumber, rubrics) {
  const runErrors = run.error ? [{ run: runNumber, grader: "실행", explanation: String(run.error), rubric: "" }] : [];
  const failedGraders = listScoredGraders(run).filter((grader) => !grader.passed).map((grader) => ({
    run: runNumber,
    grader: grader.name,
    explanation: grader.explanation ?? "",
    output: String(grader.evidence ?? "").slice(0, OUTPUT_MAX_LENGTH),
    rubric: rubrics[grader.name] ?? "",
  }));
  return [...runErrors, ...failedGraders];
}

function summarizeCase(testCase, casesDir) {
  const runs = testCase.arms.with ?? [];
  const rubrics = Object.fromEntries((testCase.graders ?? []).map(({ name, config }) => [name, config?.criteria ?? config?.pattern ?? ""]));
  const graders = summarizeGraders(testCase, runs, rubrics);
  const firstOutput = (runs[0]?.graders ?? []).map((grader) => grader.evidence).find(Boolean) ?? "";
  return {
    name: testCase.name,
    ...readFrontmatter(casesDir, testCase.name),
    prompt: testCase.promptMarkdown ?? "",
    score: testCase.aggregates?.score ?? 0,
    criteria: getCriteriaScores(runs.flatMap(listScoredGraders)),
    allPassed: graders.length > 0 && graders.every((grader) => grader.passRate === 1) && runs.every((run) => !run.error),
    graders: graders,
    output: String(firstOutput).slice(0, OUTPUT_MAX_LENGTH),
    failures: runs.flatMap((run, index) => listRunFailures(run, index + 1, rubrics)),
  };
}

function summarize(result, env) {
  const cases = result.cases.map((testCase) => summarizeCase(testCase, env.CASES_DIR));
  const runs = result.cases.flatMap((testCase) => testCase.arms.with ?? []);
  const graders = runs.flatMap(listScoredGraders);
  return {
    skill: env.SKILL ?? "",
    sha: env.SHA ?? "",
    pr: /^\d+$/.test(env.CLAUDE_PR_NUMBER ?? "") ? Number(env.CLAUDE_PR_NUMBER) : null,
    at: result.startedAt,
    model: env.MODEL ?? result.suite?.modelOverride ?? "",
    judgeModel: env.JUDGE_MODEL ?? "",
    runs: Number(env.RUNS ?? 0),
    margin: Number(env.MARGIN ?? 0.1),
    costUsd: result.costUsd ?? 0,
    partial: result.partial === true,
    overall: result.aggregates?.overallScore ?? 0,
    criteria: getCriteriaScores(graders),
    gatePassRate: getRate(graders, isPassed),
    allGatesPass: getRate(cases, (testCase) => testCase.allPassed),
    judgeRepro: getRate(graders.filter(hasManyVotes), isUnanimous),
    latencyP50: getMedian(runs.map((run) => run.durationSeconds).filter((seconds) => typeof seconds === "number")),
    cases: cases,
  };
}

function formatPercent(value) {
  return value === null || value === undefined ? "-" : `${Math.round(value * 100)}%`;
}

function formatChange(now, before) {
  if (before === null || before === undefined || now === null || now === undefined) {
    return "";
  }
  const points = Math.round((now - before) * 100);
  if (points === 0) {
    return "±0";
  }
  const sign = points > 0 ? "+" : "";
  return `${sign}${points}%p`;
}

function hasSameConditions(now, before) {
  return now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs;
}

function listProblems(now, before, options) {
  const problems = [];
  if (now.partial) {
    problems.push("비용 한도나 인증 문제로 일부만 돌았어요");
  }
  if (now.overall < options.minScore) {
    problems.push(`전체 점수 ${formatPercent(now.overall)} 가 최소 ${formatPercent(options.minScore)} 보다 낮아요`);
  }
  if (before && hasSameConditions(now, before)) {
    for (const [name, score] of Object.entries(now.criteria)) {
      const oldScore = before.criteria[name] ?? null;
      if (oldScore !== null && score < oldScore - options.margin) {
        problems.push(`${CRITERIA[name] ?? name} 이 ${formatPercent(oldScore)} → ${formatPercent(score)} 로 떨어졌어요`);
      }
    }
  }
  return problems;
}

function makeCriteriaTable(now, before) {
  const names = Object.keys({ ...CRITERIA, ...now.criteria }).filter((name) => now.criteria[name] !== undefined);
  const rows = names.map((name) => {
    const score = now.criteria[name];
    const oldScore = before?.criteria[name];
    return `| ${CRITERIA[name] ?? name} | ${formatPercent(oldScore)} | ${formatPercent(score)} | ${formatChange(score, oldScore)} |`;
  });
  return [
    "| 기준 | 이전 | 지금 | 변화 |",
    "|---|---:|---:|---:|",
    ...rows,
    `| **전체** | ${formatPercent(before?.overall)} | **${formatPercent(now.overall)}** | ${formatChange(now.overall, before?.overall)} |`,
  ];
}

function makeCaseTable(now, before) {
  const rows = now.cases.map((testCase) => {
    const oldCase = before?.cases.find((found) => found.name === testCase.name);
    const failed = [...new Set(testCase.failures.map((failure) => failure.grader))].join(", ") || "없음";
    return `| ${testCase.name} | ${formatPercent(oldCase?.score)} | ${formatPercent(testCase.score)} | ${failed} |`;
  });
  return ["| 사례 | 이전 | 지금 | 실패한 채점 |", "|---|---:|---:|---|", ...rows];
}

function makeReport(now, before, options) {
  const problems = listProblems(now, before, options);
  const lines = [`## 🧪 Eval — ${now.skill}`, ""];
  if (problems.length === 0) {
    lines.push("✅ 통과", "");
  } else {
    lines.push("❌ 막음", "", ...problems.map((problem) => `- ${problem}`), "");
  }
  if (before && !hasSameConditions(now, before)) {
    const oldConditions = `${before.model}/${before.judgeModel}/${before.runs}회`;
    lines.push(`⚠️ 조건이 달라 견주지 않았어요 (이전 ${oldConditions}, 지금 ${now.model}/${now.judgeModel}/${now.runs}회)`, "");
  }
  lines.push(...makeCriteriaTable(now, before), "");
  lines.push(...makeCaseTable(now, before), "");
  lines.push(`모델 ${now.model} · 채점 ${now.judgeModel} · 사례당 ${now.runs}회 · $${now.costUsd.toFixed(2)}`);
  return { text: lines.join("\n") + "\n", problems: problems };
}

function makeOneLine(text) {
  return text.replace(/\s+/g, " ").trim();
}

function makeCaseFailureLog(testCase) {
  const lines = [`## ${testCase.name} (${formatPercent(testCase.score)})`, ""];
  if (testCase.prompt) {
    lines.push("요청:", "", testCase.prompt, "");
  }
  for (const failure of testCase.failures) {
    lines.push(`- ${failure.run}회차 \`${failure.grader}\` 실패: ${makeOneLine(failure.explanation)}`);
    if (failure.rubric) {
      lines.push(`  - 채점 기준: ${makeOneLine(failure.rubric)}`);
    }
  }
  const outputs = new Map(testCase.failures.filter((failure) => failure.output).map((failure) => [failure.run, failure.output]));
  for (const [run, output] of outputs) {
    lines.push("", `<details><summary>${run}회차 스킬의 답</summary>`, "", "```markdown", output, "```", "", "</details>");
  }
  return [...lines, ""];
}

function makeFailureLog(summary) {
  const failedCases = summary.cases.filter((testCase) => testCase.failures.length > 0);
  if (failedCases.length === 0) {
    return "실패한 사례가 없어요.\n";
  }
  return [`# ${summary.skill} Eval 실패 로그`, "", ...failedCases.flatMap(makeCaseFailureLog)].join("\n");
}

function readJson(path) {
  if (!path || !fs.existsSync(path) || fs.statSync(path).size === 0) {
    return null;
  }
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

if (require.main === module) {
  const [command, path, basePath] = process.argv.slice(2);
  if (command === "summary") {
    process.stdout.write(JSON.stringify(summarize(readJson(path), process.env), null, 2) + "\n");
  } else if (command === "report") {
    const options = { margin: Number(process.env.MARGIN ?? 0.1), minScore: Number(process.env.MIN_SCORE ?? 0) };
    const report = makeReport(readJson(path), readJson(basePath), options);
    process.stdout.write(report.text);
    process.exitCode = report.problems.length === 0 ? 0 : 1;
  } else if (command === "failures") {
    process.stdout.write(makeFailureLog(readJson(path)));
  }
}

module.exports = { summarize, makeReport, makeFailureLog };
