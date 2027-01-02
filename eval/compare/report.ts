import type { Baseline, CaseScore, CaseSummary, Failure, Scores, Summary } from "../types.ts";

const CRITERION_LABELS: Map<string, string> = new Map([
  ["detect", "결함 탐지"],
  ["fp", "오탐 없음"],
  ["evidence", "근거 정확성"],
]);
const OVERALL: string = "전체";
const ROUNDING_ERROR: number = 1e-9; // 0.8 - 0.1 은 0.7000000000000001 이다

interface OldScores {
  criteria: Map<string, number>;
  cases: Map<string, number>;
}

const NO_OLD_SCORES: OldScores = { criteria: new Map(), cases: new Map() };

interface ScoreChange {
  before: string;
  change: string;
}

export function listProblems(now: Scores, before: Baseline | null, minScore: number): string[] {
  const problems: string[] = [];
  if (now.partial) {
    problems.push("비용 한도나 인증 문제로 일부만 돌았어요");
  }
  if (now.overall < minScore) {
    problems.push(`전체 점수 ${formatPercent(now.overall)} 가 최소 ${formatPercent(minScore)} 보다 낮아요`);
  }
  if (before !== null && hasSameConditions(now, before)) {
    problems.push(...listDroppedCriteria(now, before));
  }
  return problems;
}

export function makeReport(now: Summary, before: Baseline | null): string {
  if (before === null) {
    return formatReport(now, [], NO_OLD_SCORES);
  }
  return formatReport(now, makeConditionNotice(now, before), getOldScores(before));
}

// 모델이나 반복이 다르면 점수 차이가 스킬 때문인지 알 수 없어 견주지 않는다
function hasSameConditions(now: Baseline, before: Baseline): boolean {
  return formatConditions(now) === formatConditions(before);
}

function formatConditions({ model, judgeModel, runs }: Baseline): string {
  return `${model}/${judgeModel}/${runs}회`;
}

function makeConditionNotice(now: Baseline, before: Baseline): string[] {
  if (hasSameConditions(now, before)) {
    return [];
  }
  const conditions: string = `이전 ${formatConditions(before)}, 지금 ${formatConditions(now)}`;
  return [`⚠️ 조건이 달라 견주지 않았어요 (${conditions})`, ""];
}

function getOldScores({ overall, criteria, cases }: Baseline): OldScores {
  return {
    criteria: new Map([...Object.entries(criteria), [OVERALL, overall]]),
    cases: new Map(cases.map(({ name, score }: CaseScore): [string, number] => [name, score])),
  };
}

function listDroppedCriteria(now: Scores, before: Baseline): string[] {
  const oldScores: Map<string, number> = getOldScores(before).criteria;
  const problems: string[] = [];
  for (const [name, score] of Object.entries(now.criteria)) {
    const oldScore: number | undefined = oldScores.get(name);
    if (oldScore !== undefined && score < oldScore - now.margin - ROUNDING_ERROR) {
      const change: string = `${formatPercent(oldScore)} → ${formatPercent(score)}`;
      problems.push(`${getCriterionLabel(name)} 점수가 ${change} 로 떨어졌어요`);
    }
  }
  return problems;
}

function formatReport(now: Summary, conditionNotice: string[], oldScores: OldScores): string {
  const conditions: string = `모델 ${now.model} · 채점 ${now.judgeModel} · 사례당 ${now.runs}회`;
  const lines: string[] = [
    `## 🧪 Eval — ${now.skill}`,
    "",
    ...makeVerdict(now.problems),
    "",
    ...conditionNotice,
    ...makeCriteriaTable(now, oldScores.criteria),
    "",
    ...makeCaseTable(now.cases, oldScores.cases),
    "",
    `${conditions} · $${now.costUsd.toFixed(2)}`,
  ];
  return lines.join("\n") + "\n";
}

function makeVerdict(problems: string[]): string[] {
  if (problems.length === 0) {
    return ["✅ 통과"];
  }
  return ["❌ 막음", "", ...problems.map((problem: string): string => `- ${problem}`)];
}

function makeCriteriaTable(now: Summary, oldScores: Map<string, number>): string[] {
  const allNames: Set<string> = new Set([...CRITERION_LABELS.keys(), ...Object.keys(now.criteria)]);
  const names: string[] = [...allNames].filter((name: string): boolean => name in now.criteria);
  const rows: string[] = names.map((name: string): string => {
    const score: number = now.criteria[name];
    const { before, change }: ScoreChange = compareScore(score, oldScores.get(name));
    return `| ${getCriterionLabel(name)} | ${before} | ${formatPercent(score)} | ${change} |`;
  });
  const { before, change }: ScoreChange = compareScore(now.overall, oldScores.get(OVERALL));
  return [
    "| 기준 | 이전 | 지금 | 변화 |",
    "|---|---:|---:|---:|",
    ...rows,
    `| **${OVERALL}** | ${before} | **${formatPercent(now.overall)}** | ${change} |`,
  ];
}

function makeCaseTable(cases: CaseSummary[], oldScores: Map<string, number>): string[] {
  const rows: string[] = cases.map(({ name, score, failures }: CaseSummary): string => {
    const { before }: ScoreChange = compareScore(score, oldScores.get(name));
    const failedGraders: Set<string> = new Set(failures.map((failure: Failure): string => failure.grader));
    const failed: string = [...failedGraders].join(", ") || "없음";
    return `| ${name} | ${before} | ${formatPercent(score)} | ${failed} |`;
  });
  return ["| 사례 | 이전 | 지금 | 실패한 채점 |", "|---|---:|---:|---|", ...rows];
}

// 처음 채점했거나 새로 생긴 기준과 사례에는 앞선 점수가 없다
function compareScore(score: number, oldScore: number | undefined): ScoreChange {
  if (oldScore === undefined) {
    return { before: "-", change: "" };
  }
  return { before: formatPercent(oldScore), change: formatChange(score - oldScore) };
}

function formatChange(difference: number): string {
  const points: number = Math.round(difference * 100);
  if (points === 0) {
    return "±0";
  }
  const sign: string = points > 0 ? "+" : "";
  return `${sign}${points}%p`;
}

function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function getCriterionLabel(name: string): string {
  return CRITERION_LABELS.get(name) ?? name;
}

export function makeFailureLog({ skill, cases }: Summary): string {
  const failedCases: CaseSummary[] = cases.filter((testCase: CaseSummary): boolean => !testCase.allPassed);
  if (failedCases.length === 0) {
    return "실패한 사례가 없어요.\n";
  }
  return [`# ${skill} Eval 실패 로그`, "", ...failedCases.flatMap(makeCaseFailureLog)].join("\n");
}

function makeCaseFailureLog({ name, score, prompt, failures }: CaseSummary): string[] {
  const lines: string[] = [`## ${name} (${formatPercent(score)})`, "", "요청:", "", prompt, ""];
  const outputs: Map<number, string> = new Map();
  for (const failure of failures) {
    lines.push(`- ${failure.run}회차 \`${failure.grader}\` 실패: ${makeOneLine(failure.explanation)}`);
    if (failure.rubric !== "") {
      lines.push(`  - 채점 기준: ${makeOneLine(failure.rubric)}`);
    }
    if (failure.output !== "") {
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

function makeOneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
