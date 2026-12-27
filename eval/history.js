// 이 파일이 하는 일: 이번 요약의 점수를 추이 파일(history.json)의 맨 끝에 하나 더한다
//
//   node history.js <추이 파일> <요약 파일>
const fs = require("fs");

function readJson(path) {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

const [historyPath, summaryPath] = process.argv.slice(2);
const summary = readJson(summaryPath);
const savedPoints = fs.existsSync(historyPath) ? readJson(historyPath) : [];

// 같은 커밋을 다시 채점했으면 앞의 것을 지우고 새 점수만 남긴다
const history = savedPoints.filter((point) => point.sha !== summary.sha);
history.push({
  sha: summary.sha,
  at: summary.at,
  model: summary.model,
  judgeModel: summary.judgeModel,
  runs: summary.runs,
  costUsd: summary.costUsd,
  partial: summary.partial,
  overall: summary.overall,
  criteria: summary.criteria,
  gatePassRate: summary.gatePassRate,
  allGatesPass: summary.allGatesPass,
  judgeRepro: summary.judgeRepro,
  latencyP50: summary.latencyP50,
});
fs.writeFileSync(historyPath, JSON.stringify(history, null, 2) + "\n");
