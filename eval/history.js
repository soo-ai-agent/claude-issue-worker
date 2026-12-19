// 점수 추이 파일(history.json)에 이번 결과를 한 줄 더한다. 사례별 사유는 빼고 점수만 둔다
//   history.js <history.json> <요약>
const fs = require("fs");

const [historyPath, summaryPath] = process.argv.slice(2);
const history = fs.existsSync(historyPath) ? JSON.parse(fs.readFileSync(historyPath, "utf8")) : [];
const summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));
history.push({
  sha: summary.sha,
  at: summary.at,
  model: summary.model,
  judgeModel: summary.judgeModel,
  runs: summary.runs,
  costUsd: summary.costUsd,
  overall: summary.overall,
  criteria: summary.criteria,
  gatePassRate: summary.gatePassRate,
  allGatesPass: summary.allGatesPass,
  judgeRepro: summary.judgeRepro,
  latencyP50: summary.latencyP50,
});
fs.writeFileSync(historyPath, JSON.stringify(history, null, 2) + "\n");
