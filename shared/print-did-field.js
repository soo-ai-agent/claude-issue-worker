// 표준 입력으로 받은 「한 일: <문장>」 줄을 로그 머리말의 " did=<문장>" 칸으로 바꿔 출력한다. 문장이 없으면 출력하지 않는다
const fs = require("fs");

const MAX_LENGTH = 200;

const line = fs.readFileSync(0, "utf8");
const sentence = line.replace(/^한 일: /, "");
// 머리말은 한 줄이라 줄바꿈과 겹친 빈칸을 빈칸 하나로 바꾼다
const did = sentence.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
if (did !== "") {
  process.stdout.write(` did=${did}`);
}
