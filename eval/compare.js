// 이 파일이 하는 일: 스킬 채점 결과를 요약하고, 앞선 결과와 견주고, 실패를 모으는 명령이다
//
//   node compare.js summary <채점 결과>        요약 JSON 을 찍는다
//   node compare.js report <요약> <앞선 요약>   견준 보고를 찍는다. 점수가 떨어져 막아야 하면 종료 코드가 1 이다
//   node compare.js failures <요약>           실패한 사례를 글로 찍는다
const fs = require("fs");
const { makeFailureLog, makeReport } = require("./compare/report");
const { summarize } = require("./compare/summary");

// 처음 채점할 때는 앞선 요약이 없거나 빈 파일이다
function readJson(path) {
  if (!path || !fs.existsSync(path) || fs.statSync(path).size === 0) {
    return null;
  }
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function printSummary(resultPath) {
  const summary = summarize(readJson(resultPath), process.env);
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

function printReport(summaryPath, oldSummaryPath) {
  const options = {
    margin: Number(process.env.MARGIN ?? 0.1),
    minScore: Number(process.env.MIN_SCORE ?? 0),
  };
  const report = makeReport(readJson(summaryPath), readJson(oldSummaryPath), options);
  process.stdout.write(report.text);
  process.exitCode = report.problems.length === 0 ? 0 : 1;
}

if (require.main === module) {
  const [command, path, oldPath] = process.argv.slice(2);
  if (command === "summary") {
    printSummary(path);
  } else if (command === "report") {
    printReport(path, oldPath);
  } else if (command === "failures") {
    process.stdout.write(makeFailureLog(readJson(path)));
  }
}

module.exports = { summarize, makeReport, makeFailureLog };
