// Eval 결과(claude plugin eval 의 aggregate-result.json)를 기준별 점수로 줄이고, 앞선 결과와 견준다.
//   summary <결과 파일>             → 요약 JSON (기준별·사례별 점수, 채점기별 통과율, 스킬의 답, 실패한 채점 사유)
//   report <요약> [<앞선 요약>]     → 마크다운 보고. 떨어졌으면 종료 코드 1
//   failures <요약>                 → 실패 로그 마크다운. Claude 에게 스킬을 고치게 할 때 준다
// 기준은 채점기 이름의 앞부분이다: detect-*, fp-*, evidence-*
const fs = require("fs");

const CRITERIA = { detect: "결함 탐지", fp: "오탐 없음", evidence: "근거 정확성" };
// 실패 로그에 넣는 스킬의 답. 기록 브랜치에 쌓이므로 길이를 자른다
const OUTPUT_MAX_LENGTH = 4000;
const EXPLANATION_MAX_LENGTH = 1000;

function criterionOf(graderName) {
  return graderName.split("-")[0];
}

function mean(numbers) {
  return numbers.length === 0 ? null : numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
}

function median(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// 채점 모델은 같은 답을 세 번 판정한다. 셋이 다 같으면 그 판정은 흔들리지 않은 것이다. regex 채점기는 투표가 없어 뺀다
function isUnanimous(grader) {
  const votes = grader.judgeVotes;
  return Array.isArray(votes) && votes.length > 1 ? votes.every((vote) => vote === votes[0]) : null;
}

// 사례 설명과 태그는 prompt.md 머리말에 있다. 결과 파일에는 남지 않아 사례 폴더에서 읽는다
function frontmatterOf(casesDir, name) {
  const path = casesDir ? `${casesDir}/${name}/prompt.md` : "";
  const text = path && fs.existsSync(path) ? fs.readFileSync(path, "utf8") : "";
  const head = text.startsWith("---") ? text.split(/^---\s*$/m)[1] ?? "" : "";
  const field = (key) => (head.match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1] ?? "").trim();
  const tags = field("tags").replace(/^\[|\]$/g, "").split(",").map((tag) => tag.trim()).filter(Boolean);
  return { description: field("description"), tags: tags };
}

function graderCells(testCase, runs, rubrics) {
  const types = Object.fromEntries((testCase.graders ?? []).map((grader) => [grader.name, grader.type ?? ""]));
  const byName = new Map();
  for (const run of runs) {
    for (const grader of (run.graders ?? []).filter((found) => found.scored !== false)) {
      if (!byName.has(grader.name)) {
        byName.set(grader.name, []);
      }
      byName.get(grader.name).push(grader);
    }
  }
  return [...byName].map(([name, results]) => {
    const judged = results.map(isUnanimous).filter((unanimous) => unanimous !== null);
    const shown = results.find((grader) => !grader.passed) ?? results[0];
    return {
      name: name,
      type: types[name] ?? "",
      criterion: criterionOf(name),
      passRate: mean(results.map((grader) => (grader.passed ? 1 : 0))),
      runs: results.length,
      judged: judged.length,
      unanimous: judged.filter(Boolean).length,
      explanation: String(shown.explanation ?? "").slice(0, EXPLANATION_MAX_LENGTH),
      rubric: rubrics[name] ?? "",
    };
  });
}

function scoresByCriterion(graderResults) {
  const scores = {};
  for (const grader of graderResults) {
    (scores[criterionOf(grader.name)] ??= []).push(grader.passed ? 1 : 0);
  }
  return Object.fromEntries(Object.entries(scores).map(([name, values]) => [name, mean(values)]));
}

function summarize(result, env) {
  const all = [];
  const durations = [];
  const cases = result.cases.map((testCase) => {
    const runs = testCase.arms.with ?? [];
    const graders = runs.flatMap((run) => (run.graders ?? []).filter((grader) => grader.scored !== false));
    all.push(...graders);
    durations.push(...runs.map((run) => run.durationSeconds).filter((seconds) => typeof seconds === "number"));
    const failures = runs.flatMap((run, index) => [
      ...(run.error ? [{ run: index + 1, grader: "실행", explanation: String(run.error) }] : []),
      ...(run.graders ?? [])
        .filter((grader) => grader.scored !== false && !grader.passed)
        .map((grader) => ({
          run: index + 1,
          grader: grader.name,
          explanation: grader.explanation ?? "",
          output: String(grader.evidence ?? "").slice(0, OUTPUT_MAX_LENGTH),
        })),
    ]);
    const rubrics = Object.fromEntries((testCase.graders ?? []).map((grader) => [grader.name, grader.config?.criteria ?? grader.config?.pattern ?? ""]));
    for (const failure of failures) {
      failure.rubric = rubrics[failure.grader] ?? "";
    }
    const cells = graderCells(testCase, runs, rubrics);
    const firstOutput = (runs[0]?.graders ?? []).map((grader) => grader.evidence).find((evidence) => evidence);
    return {
      name: testCase.name,
      ...frontmatterOf(env.CASES_DIR, testCase.name),
      prompt: testCase.promptMarkdown ?? "",
      score: testCase.aggregates?.score ?? 0,
      criteria: scoresByCriterion(graders),
      // 회차가 실패하면 채점기가 돌지 않으므로 모든 채점과 함께 실행 오류도 없어야 다 통과다
      allPassed: cells.length > 0 && cells.every((cell) => cell.passRate === 1) && runs.every((run) => !run.error),
      graders: cells,
      output: String(firstOutput ?? "").slice(0, OUTPUT_MAX_LENGTH),
      failures: failures,
    };
  });
  const judged = all.map(isUnanimous).filter((unanimous) => unanimous !== null);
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
    criteria: scoresByCriterion(all),
    gatePassRate: mean(all.map((grader) => (grader.passed ? 1 : 0))),
    allGatesPass: mean(cases.map((testCase) => (testCase.allPassed ? 1 : 0))),
    judgeRepro: mean(judged.map((unanimous) => (unanimous ? 1 : 0))),
    latencyP50: median(durations),
    cases: cases,
  };
}

function percent(value) {
  return value === null || value === undefined ? "-" : `${Math.round(value * 100)}%`;
}

function change(now, before) {
  if (before === null || before === undefined || now === null || now === undefined) {
    return "";
  }
  const points = Math.round((now - before) * 100);
  return points === 0 ? "±0" : `${points > 0 ? "+" : ""}${points}%p`;
}

// 모델·채점 모델·반복 횟수가 다르면 점수 차이가 스킬 때문인지 알 수 없다
function sameConditions(now, before) {
  return now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs;
}

/** 떨어진 기준과 막을 이유를 돌려준다. 이유가 없으면 통과다. */
function problemsOf(now, before, options) {
  const problems = [];
  if (now.partial) {
    problems.push("비용 한도나 인증 문제로 일부만 돌았어요");
  }
  if (now.overall < options.minScore) {
    problems.push(`전체 점수 ${percent(now.overall)} 가 최소 ${percent(options.minScore)} 보다 낮아요`);
  }
  if (before && sameConditions(now, before)) {
    for (const [name, value] of Object.entries(now.criteria)) {
      const old = before.criteria[name];
      if (old !== undefined && old !== null && value < old - options.margin) {
        problems.push(`${CRITERIA[name] ?? name} 이 ${percent(old)} → ${percent(value)} 로 떨어졌어요`);
      }
    }
  }
  return problems;
}

function report(now, before, options) {
  const problems = problemsOf(now, before, options);
  const lines = [`## 🧪 Eval — ${now.skill}`, ""];
  lines.push(problems.length === 0 ? "✅ 통과" : `❌ 막음\n\n${problems.map((p) => `- ${p}`).join("\n")}`, "");
  if (before && !sameConditions(now, before)) {
    lines.push(`⚠️ 조건이 달라 견주지 않았어요 (이전 ${before.model}/${before.judgeModel}/${before.runs}회, 지금 ${now.model}/${now.judgeModel}/${now.runs}회)`, "");
  }
  lines.push("| 기준 | 이전 | 지금 | 변화 |", "|---|---:|---:|---:|");
  for (const name of Object.keys({ ...CRITERIA, ...now.criteria })) {
    if (now.criteria[name] === undefined) {
      continue;
    }
    lines.push(`| ${CRITERIA[name] ?? name} | ${percent(before?.criteria[name])} | ${percent(now.criteria[name])} | ${change(now.criteria[name], before?.criteria[name])} |`);
  }
  lines.push(`| **전체** | ${percent(before?.overall)} | **${percent(now.overall)}** | ${change(now.overall, before?.overall)} |`, "");
  lines.push("| 사례 | 이전 | 지금 | 실패한 채점 |", "|---|---:|---:|---|");
  for (const testCase of now.cases) {
    const old = before?.cases.find((found) => found.name === testCase.name);
    const failed = [...new Set(testCase.failures.map((failure) => failure.grader))].join(", ") || "없음";
    lines.push(`| ${testCase.name} | ${percent(old?.score)} | ${percent(testCase.score)} | ${failed} |`);
  }
  lines.push("", `모델 ${now.model} · 채점 ${now.judgeModel} · 사례당 ${now.runs}회 · $${now.costUsd.toFixed(2)}`);
  return { text: lines.join("\n") + "\n", problems: problems };
}

function failures(summary) {
  const lines = [`# ${summary.skill} Eval 실패 로그`, ""];
  for (const testCase of summary.cases.filter((found) => found.failures.length > 0)) {
    lines.push(`## ${testCase.name} (${percent(testCase.score)})`, "");
    const prompt = testCase.prompt ? [`요청:`, "", testCase.prompt, ""] : [];
    lines.push(...prompt);
    for (const failure of testCase.failures) {
      lines.push(`- ${failure.run}회차 \`${failure.grader}\` 실패: ${failure.explanation.replace(/\s+/g, " ").trim()}`);
      if (failure.rubric) {
        lines.push(`  - 채점 기준: ${failure.rubric.replace(/\s+/g, " ").trim()}`);
      }
    }
    // 같은 회차의 답은 한 번만 붙인다
    const outputs = new Map(testCase.failures.filter((failure) => failure.output).map((failure) => [failure.run, failure.output]));
    for (const [run, output] of outputs) {
      lines.push("", `<details><summary>${run}회차 스킬의 답</summary>`, "", "```markdown", output, "```", "", "</details>");
    }
    lines.push("");
  }
  return lines.length === 2 ? "실패한 사례가 없어요.\n" : lines.join("\n");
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
    const result = report(readJson(path), readJson(basePath), options);
    process.stdout.write(result.text);
    process.exitCode = result.problems.length === 0 ? 0 : 1;
  } else if (command === "failures") {
    process.stdout.write(failures(readJson(path)));
  }
}

module.exports = { summarize, report, failures };
