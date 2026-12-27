// 보고에서 엔진이 읽는 한 줄(`이름: 값`)의 값을 출력한다. 쓰기: read-report-line.js <이름> <보고 파일>
const fs = require("fs");

// 멈춤 코멘트의 한 줄에 넣을 만큼만 낸다
const MAX_LENGTH = 300;

const name = process.argv[2];
const report = fs.readFileSync(process.argv[3], "utf8");

// 맞는 줄: REASON: 까닭, - **REASON: 까닭
const linePattern = new RegExp("^[\\s#>*-]*" + name + ":[ \\t]*(.*)$", "m");
const match = linePattern.exec(report);
if (match !== null) {
  process.stdout.write(match[1].trim().slice(0, MAX_LENGTH));
}
