// 이 파일이 하는 일: 요약(summary.json)을 사람이 읽는 글로 바꾼다. 앞선 결과와 견준 보고와 실패 로그를 만든다

const CRITERIA = { detect: "결함 탐지", fp: "오탐 없음", evidence: "근거 정확성" };

function isMissing(value) {
  return value === null || value === undefined;
}

function formatPercent(value) {
  if (isMissing(value)) {
    return "-";
  }
  return `${Math.round(value * 100)}%`;
}

// 0.6 에서 0.8 로 오르면 "+20%p"
function formatChange(now, before) {
  if (isMissing(before) || isMissing(now)) {
    return "";
  }
  const points = Math.round((now - before) * 100);
  if (points === 0) {
    return "±0";
  }
  const sign = points > 0 ? "+" : "";
  return `${sign}${points}%p`;
}

// 모델이나 반복이 다르면 점수 차이가 스킬 때문인지 알 수 없어 견주지 않는다
function hasSameConditions(now, before) {
  const isSameModel = now.model === before.model && now.judgeModel === before.judgeModel;
  return isSameModel && now.runs === before.runs;
}

function listDroppedCriteria(now, before, margin) {
  const problems = [];
  for (const [name, score] of Object.entries(now.criteria)) {
    const oldScore = before.criteria[name];
    const hasDropped = !isMissing(oldScore) && score < oldScore - margin;
    if (hasDropped) {
      const label = CRITERIA[name] ?? name;
      const change = `${formatPercent(oldScore)} → ${formatPercent(score)}`;
      problems.push(`${label} 이 ${change} 로 떨어졌어요`);
    }
  }
  return problems;
}

function listProblems(now, before, options) {
  const problems = [];
  if (now.partial) {
    problems.push("비용 한도나 인증 문제로 일부만 돌았어요");
  }
  if (now.overall < options.minScore) {
    const score = formatPercent(now.overall);
    const minScore = formatPercent(options.minScore);
    problems.push(`전체 점수 ${score} 가 최소 ${minScore} 보다 낮아요`);
  }
  if (before && hasSameConditions(now, before)) {
    problems.push(...listDroppedCriteria(now, before, options.margin));
  }
  return problems;
}

function makeCriteriaTable(now, before) {
  const allNames = Object.keys({ ...CRITERIA, ...now.criteria });
  const names = allNames.filter((name) => now.criteria[name] !== undefined);
  const rows = names.map((name) => {
    const label = CRITERIA[name] ?? name;
    const score = now.criteria[name];
    const oldScore = before?.criteria[name];
    const change = formatChange(score, oldScore);
    return `| ${label} | ${formatPercent(oldScore)} | ${formatPercent(score)} | ${change} |`;
  });

  const overall = formatPercent(now.overall);
  const oldOverall = formatPercent(before?.overall);
  const overallChange = formatChange(now.overall, before?.overall);
  return [
    "| 기준 | 이전 | 지금 | 변화 |",
    "|---|---:|---:|---:|",
    ...rows,
    `| **전체** | ${oldOverall} | **${overall}** | ${overallChange} |`,
  ];
}

function makeCaseTable(now, before) {
  const rows = now.cases.map((testCase) => {
    const oldCase = before?.cases.find((found) => found.name === testCase.name);
    const oldScore = formatPercent(oldCase?.score);
    const score = formatPercent(testCase.score);
    const failedGraders = new Set(testCase.failures.map((failure) => failure.grader));
    const failed = [...failedGraders].join(", ") || "없음";
    return `| ${testCase.name} | ${oldScore} | ${score} | ${failed} |`;
  });
  return ["| 사례 | 이전 | 지금 | 실패한 채점 |", "|---|---:|---:|---|", ...rows];
}

function formatConditions(summary) {
  return `${summary.model}/${summary.judgeModel}/${summary.runs}회`;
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
    const conditions = `이전 ${formatConditions(before)}, 지금 ${formatConditions(now)}`;
    lines.push(`⚠️ 조건이 달라 견주지 않았어요 (${conditions})`, "");
  }
  lines.push(...makeCriteriaTable(now, before), "");
  lines.push(...makeCaseTable(now, before), "");

  const cost = `$${now.costUsd.toFixed(2)}`;
  lines.push(`모델 ${now.model} · 채점 ${now.judgeModel} · 사례당 ${now.runs}회 · ${cost}`);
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

  const outputs = new Map(); // 회차 → 그 회차에 스킬이 낸 답
  for (const failure of testCase.failures) {
    const explanation = makeOneLine(failure.explanation);
    lines.push(`- ${failure.run}회차 \`${failure.grader}\` 실패: ${explanation}`);
    if (failure.rubric) {
      lines.push(`  - 채점 기준: ${makeOneLine(failure.rubric)}`);
    }
    if (failure.output) {
      outputs.set(failure.run, failure.output);
    }
  }

  for (const [run, output] of outputs) {
    lines.push("", `<details><summary>${run}회차 스킬의 답</summary>`, "");
    lines.push("```markdown", output, "```", "", "</details>");
  }
  lines.push("");
  return lines;
}

function makeFailureLog(summary) {
  const failedCases = summary.cases.filter((testCase) => testCase.failures.length > 0);
  if (failedCases.length === 0) {
    return "실패한 사례가 없어요.\n";
  }
  const lines = [`# ${summary.skill} Eval 실패 로그`, ""];
  lines.push(...failedCases.flatMap(makeCaseFailureLog));
  return lines.join("\n");
}

module.exports = { makeReport, makeFailureLog };
