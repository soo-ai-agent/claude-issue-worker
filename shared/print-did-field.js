const fs = require("fs");

const MAX_LENGTH = 200;

const line = fs.readFileSync(0, "utf8");
const sentence = line.replace(/^한 일: /, "");
// 로그 머리말은 한 줄이어야 한다
const did = sentence.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
if (did !== "") {
  process.stdout.write(` did=${did}`);
}
