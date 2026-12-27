// 이 파일이 하는 일: 결과 보고가 너무 길면 앞부분만 남기고 잘렸다고 적는다.
// 쓰기: node cut-report.js <보고 파일> <최대 글자 수>
const fs = require("fs");

const [reportFile, maxLengthText] = process.argv.slice(2);
const maxLength = Number(maxLengthText);
const report = fs.readFileSync(reportFile, "utf8");

if (report.length > maxLength) {
  process.stdout.write(report.slice(0, maxLength));
  process.stdout.write("\n\n_(보고가 길어 잘렸어요 — 전체는 잡 아티팩트 claude-out.txt)_");
} else {
  process.stdout.write(report);
}
