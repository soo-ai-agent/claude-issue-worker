// 점수 추이 파일(history.json)에 이번 결과를 한 줄 더한다. 사례별 사유는 빼고 점수만 둔다
//   history.js <history.json> <요약>
const fs = require("fs");

const [historyPath, summaryPath] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));
// 새 커밋 없이 다시 돌리면 같은 sha 다. 앞 줄을 지워 한 커밋에 한 줄만 둔다
const history = (fs.existsSync(historyPath) ? JSON.parse(fs.readFileSync(historyPath, "utf8")) : [])
  .filter((point) => point.sha !== summary.sha);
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
