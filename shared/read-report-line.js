const fs = require("fs");

const MAX_LENGTH = 300;

const name = process.argv[2];
const report = fs.readFileSync(process.argv[3], "utf8");

// 맞는 줄: REASON: 까닭, - **REASON: 까닭
const linePattern = new RegExp("^[\\s#>*-]*" + name + ":[ \\t]*(.*)$", "m");
const match = linePattern.exec(report);
if (match !== null) {
  process.stdout.write(match[1].trim().slice(0, MAX_LENGTH));
}
