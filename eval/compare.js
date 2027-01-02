//   node compare.js summary <채점 결과> <앞선 요약>   요약 JSON 을 찍는다. problems 가 비어 있지 않으면 막는다
//   node compare.js report <요약> <앞선 요약>         견준 보고를 찍는다. 막아야 하면 종료 코드가 1 이다
//   node compare.js failures <요약>                  실패한 사례를 글로 찍는다
const fs = require("fs");
const { listProblems, makeFailureLog, makeReport } = require("./compare/report");
const { summarize } = require("./compare/summary");

// 처음 채점할 때는 앞선 요약이 없거나 빈 파일이다
function readJson(path) {
  if (!path || !fs.existsSync(path) || fs.statSync(path).size === 0) {
    return null;
  }
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function printSummary(resultPath, oldSummaryPath) {
  const options = {
    margin: Number(process.env.MARGIN ?? 0.1),
    minScore: Number(process.env.MIN_SCORE ?? 0),
  };
  const summary = summarize(readJson(resultPath), process.env);
  // 대시보드가 통과인지 따로 계산하지 않고 이 판정을 읽는다
  summary.problems = listProblems(summary, readJson(oldSummaryPath), options);
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

function printReport(summaryPath, oldSummaryPath) {
  const summary = readJson(summaryPath);
  process.stdout.write(makeReport(summary, readJson(oldSummaryPath)));
  process.exitCode = summary.problems.length === 0 ? 0 : 1;
}

if (require.main === module) {
  const [command, path, oldPath] = process.argv.slice(2);
  if (command === "summary") {
    printSummary(path, oldPath);
  } else if (command === "report") {
    printReport(path, oldPath);
  } else if (command === "failures") {
    process.stdout.write(makeFailureLog(readJson(path)));
  }
}

module.exports = { summarize, listProblems, makeReport, makeFailureLog };
