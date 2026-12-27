// 이 파일이 하는 일: Claude 실행 기록에서 마지막 결과 보고를 꺼내 찍는다
const fs = require("fs");

const LOG_FILE = "/tmp/claude-log.jsonl";
const NO_RESULT_TEXT = "(결과 텍스트 없음 — 잡 로그의 스트림 참조)";

function readLogLines() {
  try {
    return fs.readFileSync(LOG_FILE, "utf8").trim().split("\n");
  } catch (error) {
    return [];
  }
}

function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch (error) {
    return null;
  }
}

function getLastResultText(lines) {
  const newestFirst = [...lines].reverse();
  for (const line of newestFirst) {
    const event = parseLine(line);
    if (event && event.type === "result") {
      return event.result || "";
    }
  }
  return "";
}

const resultText = getLastResultText(readLogLines());
process.stdout.write(resultText || NO_RESULT_TEXT);
