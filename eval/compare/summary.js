// 이 파일이 하는 일: 채점 결과(result.json)를 스킬 하나의 요약(summary.json)으로 줄인다
//
// 사례(case)를 여러 번 돌리고(run), 돌릴 때마다 채점기(grader) 여럿이 통과인지 아닌지를 매긴다
// 채점기 이름의 앞부분이 기준이다: detect-comment 는 detect(결함 탐지) 기준이다
const fs = require("fs");

const OUTPUT_MAX_LENGTH = 4000;
const EXPLANATION_MAX_LENGTH = 1000;
const FRONTMATTER_LINE = /^---\s*$/m; // 머리말을 여닫는 "---" 줄
const LIST_BRACKETS = /^\[|\]$/g; // "[주석, 탐지]" 의 양끝 괄호
const ONLY_DIGITS = /^\d+$/; // "12"

function getCriterion(graderName) {
  return graderName.split("-")[0];
}

function getRate(items, isCounted) {
  if (items.length === 0) {
    return null;
  }
  return items.filter(isCounted).length / items.length;
}

function getMedian(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  const sorted = [...numbers].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }
  return (sorted[middle - 1] + sorted[middle]) / 2;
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

// 채점 모델이 매기는 채점기만 표(judgeVotes)가 여럿이다
function hasManyVotes(grader) {
  return Array.isArray(grader.judgeVotes) && grader.judgeVotes.length > 1;
}

function isUnanimous(grader) {
  return grader.judgeVotes.every((vote) => vote === grader.judgeVotes[0]);
}

function listRuns(testCase) {
  return testCase.arms.with ?? [];
}

function listScoredGraders(run) {
  const graders = run.graders ?? [];
  return graders.filter((grader) => grader.scored !== false);
}

// 사례의 prompt.md 맨 위, --- 와 --- 사이의 글
function readFrontmatter(casesDir, caseName) {
  const path = `${casesDir}/${caseName}/prompt.md`;
  if (!casesDir || !fs.existsSync(path)) {
    return "";
  }
  const text = fs.readFileSync(path, "utf8");
  if (!text.startsWith("---")) {
    return "";
  }
  return text.split(FRONTMATTER_LINE)[1] ?? "";
}

// 머리말의 「description: 주석을 짚는가」 줄에서 뒤의 값만 꺼낸다
function readField(frontmatter, name) {
  const fieldLine = new RegExp(`^${name}:\\s*(.*)$`, "m");
  const match = frontmatter.match(fieldLine);
  return match ? match[1].trim() : "";
}

function readCaseLabels(casesDir, caseName) {
  const frontmatter = readFrontmatter(casesDir, caseName);
  const tagText = readField(frontmatter, "tags").replace(LIST_BRACKETS, "");
  const tags = tagText.split(",").map((tag) => tag.trim());
  return { description: readField(frontmatter, "description"), tags: tags.filter(Boolean) };
}

function getCriteriaScores(graders) {
  const groups = groupBy(graders, (grader) => getCriterion(grader.name));
  const scores = {};
  for (const [criterion, results] of groups) {
    scores[criterion] = getRate(results, isPassed);
  }
  return scores;
}

// 채점기 이름 → 채점기가 보는 글(llm 은 기준 문장, regex 는 정규식)
function getRubrics(testCase) {
  const rubrics = {};
  for (const { name, config } of testCase.graders ?? []) {
    rubrics[name] = config?.criteria ?? config?.pattern ?? "";
  }
  return rubrics;
}

function getGraderTypes(testCase) {
  const types = {};
  for (const { name, type } of testCase.graders ?? []) {
    types[name] = type ?? "";
  }
  return types;
}

// 채점기 하나가 모든 회차에서 낸 결과를 하나로 모은다. 설명은 실패한 회차의 것을 먼저 고른다
function summarizeGrader(name, results, type, rubric) {
  const judged = results.filter(hasManyVotes);
  const firstFailed = results.find((grader) => !grader.passed);
  const shown = firstFailed ?? results[0];
  return {
    name: name,
    type: type,
    criterion: getCriterion(name),
    passRate: getRate(results, isPassed),
    runs: results.length,
    judged: judged.length,
    unanimous: judged.filter(isUnanimous).length,
    explanation: String(shown.explanation ?? "").slice(0, EXPLANATION_MAX_LENGTH),
    rubric: rubric,
  };
}

function summarizeGraders(testCase, rubrics) {
  const types = getGraderTypes(testCase);
  const scoredGraders = listRuns(testCase).flatMap(listScoredGraders);
  const groups = groupBy(scoredGraders, (grader) => grader.name);
  return [...groups].map(([name, results]) =>
    summarizeGrader(name, results, types[name] ?? "", rubrics[name] ?? ""),
  );
}

function listRunFailures(run, runNumber, rubrics) {
  const failures = [];
  if (run.error) {
    failures.push({
      run: runNumber,
      grader: "실행",
      explanation: String(run.error),
      rubric: "",
    });
  }
  for (const grader of listScoredGraders(run)) {
    if (grader.passed) {
      continue;
    }
    failures.push({
      run: runNumber,
      grader: grader.name,
      explanation: grader.explanation ?? "",
      output: String(grader.evidence ?? "").slice(0, OUTPUT_MAX_LENGTH),
      rubric: rubrics[grader.name] ?? "",
    });
  }
  return failures;
}

function hasPassedAll(graders, runs) {
  if (graders.length === 0 || runs.some((run) => run.error)) {
    return false;
  }
  return graders.every((grader) => grader.passRate === 1);
}

// 첫 회차에서 스킬이 낸 답. 채점기가 근거(evidence)로 남긴 것을 쓴다
function getFirstOutput(runs) {
  const graders = runs[0]?.graders ?? [];
  const evidences = graders.map((grader) => grader.evidence);
  const output = evidences.find(Boolean) ?? "";
  return String(output).slice(0, OUTPUT_MAX_LENGTH);
}

function summarizeCase(testCase, casesDir) {
  const runs = listRuns(testCase);
  const rubrics = getRubrics(testCase);
  const graders = summarizeGraders(testCase, rubrics);
  return {
    name: testCase.name,
    ...readCaseLabels(casesDir, testCase.name),
    prompt: testCase.promptMarkdown ?? "",
    score: testCase.aggregates?.score ?? 0,
    criteria: getCriteriaScores(runs.flatMap(listScoredGraders)),
    allPassed: hasPassedAll(graders, runs),
    graders: graders,
    output: getFirstOutput(runs),
    failures: runs.flatMap((run, index) => listRunFailures(run, index + 1, rubrics)),
  };
}

function getPullNumber(env) {
  const text = env.CLAUDE_PR_NUMBER ?? "";
  return ONLY_DIGITS.test(text) ? Number(text) : null;
}

function summarize(result, env) {
  const cases = result.cases.map((testCase) => summarizeCase(testCase, env.CASES_DIR));
  const runs = result.cases.flatMap(listRuns);
  const graders = runs.flatMap(listScoredGraders);
  const seconds = runs.map((run) => run.durationSeconds);
  return {
    skill: env.SKILL ?? "",
    sha: env.SHA ?? "",
    pr: getPullNumber(env),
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
    latencyP50: getMedian(seconds.filter((value) => typeof value === "number")),
    cases: cases,
  };
}

module.exports = { summarize };
