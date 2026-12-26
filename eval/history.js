const fs = require("fs");

const [historyPath, summaryPath] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(summaryPath, "utf8"));
const savedHistory = fs.existsSync(historyPath) ? JSON.parse(fs.readFileSync(historyPath, "utf8")) : [];
const history = savedHistory.filter((point) => point.sha !== summary.sha);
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
