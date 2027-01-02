import fs from "node:fs";

const MAX_LENGTH: number = 200;

const line: string = fs.readFileSync(0, "utf8");
const sentence: string = line.replace(/^한 일: /, "");
// 로그 머리말은 한 줄이어야 한다
const did: string = sentence.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
if (did !== "") {
  process.stdout.write(` did=${did}`);
}
